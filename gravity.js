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
      this.knead=new FoldSolver(this);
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
      const sx=clamp(min(.73,this.boardEdge*.76)/this.halfW,.595,1.13);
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
      this.edge=this.gel.xx-.03;
      this.boardEdge=min(this.limit-this.pad-.035,this.edge);
      this.ceiling=this.gel.cy+this.gel.yy-.045;
      this.maxLift=clamp(this.ceiling-this.ground-.73*this.span-.32,.44,1.25);
    }
    resize(floor,limit){
      const dy=floor-this.floor;
      for(const b of this.gel.beads){
        b.Y+=dy;b.oy+=dy;b.ty+=dy;
        if(this.recovering)b.restY+=dy;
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
      this.recovering=false;
      this.initial=false;this.knead.relaxing=0;this.peak=this.spread=this.squash=0;
      this.first=false;this.measure();this.snapshot();
    }
    hit(x,y){return this.gel.hit(x,y);}
    grab(p,now,existing=false){
      const g=this.gel;
      if(!this.knead.grips.size)this.stopShape();
      const b=g.pick(p.x,p.y)??g.beads.reduce((near,a)=>
        (a.x-p.x)**2+(a.y-p.y)**2<(near.x-p.x)**2+(near.y-p.y)**2?a:near);
      p.soft=true;
      p.handle={x:p.x,y:p.y,ox:p.x,oy:p.y,lift:this.h,slide:this.slide,t:now,
        down:0,vx:0,vy:0,lifted:0,light:existing};
      this.knead.grab(p.handle,b);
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
      this.active=1.1;
    }
    end(p,held,cancel,now){
      const a=p.handle;
      if(!a||!this.knead.grips.has(a))return;
      if(!cancel){this.track(p,now);this.knead.move(.012);}
      this.knead.release(a,cancel);
      if(this.knead.grips.size)return;
      const keep=cancel?0:clamp(1-(now-a.t-38)/112,0,1);
      // A purposeful lift and fast return can still throw the entire lump.
      // Ordinary downward folds or diagonal swipes don't launch it.
      const fling=a.lifted>.53&&a.oy+a.lifted-p.y>.39&&
        abs(a.x-a.ox)<.38&&a.down*keep>2.18;
      if(fling){
        this.h=max(this.h,min(this.maxLift,a.lifted*.38));
        this.vy=-min(10,a.down*keep*1.42);
        this.vx=clamp(a.vx*keep*.26,-1.8,1.8);
        this.omega=this.vx*.38;
      }else if(this.h>.12){
        this.vy=clamp(a.vy*keep*.57,-5,3);
      }
      this.active=1.65;
    }
    slam(){
      this.stopShape();
      this.launch=.23;this.active=2.8;this.vy=5.15;this.vx=-this.slide*2.7;
      this.omega=this.cx<0?1:-1;
    }
    land(speed){
      if(speed<.74||this.age-this.lastHit<.22)return;
      // A falling fold can touch down before its elastic recovery ends.
      // Keep the original grip reference across the impact snapshot.
      const returning=this.knead.elastic&&this.knead.relaxing>0;
      if(returning)for(const b of this.gel.beads){
        b.restX=b.ox;b.restY=b.oy;b.restZ=b.oz;
      }
      this.stopShape();
      this.recovering=returning;
      this.lastHit=this.age;
      this.peak=clamp(speed/7,.12,1);
      this.omega+=this.vx*.46;
      this.active=2.88;
      // Incompressible bulk flows out along BOTH board axes. Use the local
      // footprint to distribute excess thickness towards the nearest rim.
      const rx=min(this.boardEdge*.904,this.halfW*1.52+.18);
      const rz=min(.91,this.halfD*1.64+.19);
      const thick=clamp(this.volume/(PI*rx*rz)*.82,.18,min(.57,this.span*.74));
      const skew=clamp(.075*this.vx,-.14,.14);
      this.rx=rx;this.rz=rz;this.flatH=thick;
      this.retained=window.Mix?.elastic?0:.17+.18*this.peak;
      for(const b of this.gel.beads){
        const x=(b.X-this.cx)/this.halfW,z=(b.Z-this.cz)/this.halfD;
        const t=b.level=clamp((b.Y-this.low)/this.span,0,1);
        const r=hypot(x,z),theta=Math.atan2(z,x);
        const ripple=1+.04*sin(3*theta+.6)+.023*cos(5*theta-.7);
        const distance=min(.994,r*(1.26-.27*min(1,r*r))+.067*r*(1-t))*ripple;
        const reach=distance/max(.0001,r);
        b.tx=clamp(rx*x*reach+skew*(1-r*r),-this.boardEdge,this.boardEdge);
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
        if(this.recovering){
          const spring=(1-f)*release;
          b.X+=(b.restX-b.ox)*spring;
          b.Y+=(b.restY-b.oy)*spring;
          b.Z+=(b.restZ-b.oz)*spring;
        }
      }
      if(this.knead.bonds.length)this.knead.stick();
      if(t===1){
        this.peak=this.spread=this.squash=0;this.recovering=false;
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
          // Once the *material* has been stretched above the old silhouette,
          // any further pull can gradually unweight the base.
          const travel=grip.y-grip.oy;
          const pull=max(0,min(travel-.68,grip.y-this.knead.ceiling-.13));
          const lift=clamp(grip.lift+pull*.76,0,this.maxLift);
          const tx=grip.slide+.45*min(lift,1)*(grip.x-grip.ox);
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
          const speed=-this.vy;
          this.h=0;
          if(!this.knead.grips.size)this.land(speed);
          this.vy=0;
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
      const grip=held.length===1?held[0].handle:null;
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
        this.knead.move(dt);
      }else if(this.knead.relaxing>0){
        this.knead.settle(dt);
      }
      this.project(dt,grip);
      return true;
    }
  };
})();
