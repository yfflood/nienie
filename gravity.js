'use strict';
// Keep the kneaded coordinates as the material's rest shape. A second set
// of coordinates lives in the scene with y up and z towards the player.
window.GelBody=(()=>{
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const pad=.103;
  const spring=(x,v,rest,k,d,h)=>v+((rest-x)*k-v*d)*h;
  const smooth=x=>x*x*(3-2*x);
  // The compression front reaches the top about 65 ms after the foot.
  function compression(time,level){
    const u=clamp((time-.065*level)/.095,0,1);
    return 1-(1-u)**2;
  }
  return class GelBody{
    constructor(gel,floor,limit,impact,slow){
      this.gel=gel;this.impact=impact;this.slow=slow;
      this.floor=floor;this.limit=limit;
      this.x=this.z=this.vx=this.vy=this.vz=0;
      this.roll=this.omega=this.squash=this.spread=0;
      this.preload=this.peak=this.launch=0;
      this.sx=this.sy=this.sz=1;
      this.age=0;this.active=1.5;this.lastHit=-Infinity;
      this.measure();
      this.h=Math.max(0,this.low-pad-floor);
      this.first=true;
      this.initSpace();
    }
    initSpace(){
      for(const b of this.gel.beads){
        b.space={x:b.x,y:b.y,z:0,dx:0,dy:0,dz:0,vx:0,vy:0,vz:0};
      }
    }
    reorient(){
      this.initSpace();
      this.measure();
      this.active=Math.max(.3,this.active);
      this.project(.001,null);
    }
    measure(){
      let l=Infinity,r=-Infinity,lo=Infinity,hi=-Infinity;
      for(const b of this.gel.beads){
        l=Math.min(l,b.x);r=Math.max(r,b.x);lo=Math.min(lo,b.y);hi=Math.max(hi,b.y);
      }
      this.cx=(l+r)/2;this.halfW=Math.max(.1,(r-l)/2);
      this.low=lo;this.span=Math.max(.2,hi-lo);
      this.ceiling=this.gel.cy+this.gel.yy-.09;
      this.maxLift=Math.min(1.15,Math.max(.38,this.ceiling-this.floor-pad-this.span*.6));
    }
    resize(floor,limit){
      this.floor=floor;this.limit=limit;this.measure();this.active=.85;
    }
    hit(x,y){
      return this.gel.beads.some(({space:p})=>(p.x-x)**2+(p.y-y)**2<.039);
    }
    grab(p,now,existing=false){
      const g=this.gel;
      // Invert the deformed surface at the fingertip, also for midair catches.
      let d=Infinity,near;
      for(const b of g.beads){
        const dd=(b.space.x-p.x)**2+(b.space.y-p.y)**2;
        if(dd<d){d=dd;near=b;}
      }
      p.soft=true;
      const a=p.handle={x:p.x,y:p.y,ox:p.x,oy:p.y,t:now,vx:0,vy:0,down:0,
        bx:near.x,by:near.y,lift:this.h,offset:this.x,mode:this.h>.09?'carry':'touch'};
      a.local={x:near.x,y:near.y};
      if(existing&&p.clay)a.local.clay=p.clay;
      else g.grab(a.local,existing);
      this.launch=0;this.active=1;
    }
    track(p,now){
      const a=p.handle;
      if(!a)return;
      const elapsed=Math.max(.006,(now-a.t)*.001);
      const dx=p.x-a.x,dy=p.y-a.y;
      if(Math.abs(dx)+Math.abs(dy)<.0003)return;
      const w=1-Math.exp(-elapsed*23);
      a.vx+=(clamp(dx/elapsed,-11,11)-a.vx)*w;
      a.vy+=(clamp(dy/elapsed,-14,14)-a.vy)*w;
      // Store the throw speed before the grip spring brakes at the floor.
      a.down=dy>.015?0:Math.max(a.down*Math.exp(-elapsed*8),clamp(-dy/elapsed,0,11));
      a.t=now;a.x=p.x;a.y=p.y;
      if(a.mode==='touch'&&p.y-a.oy>.065&&p.y-a.oy>.53*Math.abs(p.x-a.ox))a.mode='carry';
      this.active=1;
    }
    moveMaterial(held,dt){
      const grips=[];
      for(const p of held){
        const a=p.handle;
        if(held.length===2)a.mode='shape';
        const carry=a.mode==='carry';
        const stretch=carry?.24:1;
        a.local.x=a.bx+(p.x-a.ox)*stretch/Math.max(.75,this.sx);
        a.local.y=a.by+(p.y-a.oy)*stretch/Math.max(.62,this.sy);
        grips.push(a.local);
      }
      return this.gel.move(grips,dt);
    }
    end(p,held,cancel,now){
      const a=p.handle;
      if(!cancel)this.moveMaterial(held,.005);
      if(held.length!==1)return;
      this.gel.release();
      const keep=cancel?0:clamp(1-(now-a.t-34)/112,0,1);
      if(a.mode==='carry'){
        // A quick upward flick may begin and end between two display frames.
        this.h=clamp(Math.max(this.h,(a.lift+p.y-a.oy)*.54),0,this.maxLift);
        this.vy=clamp((a.down>1.4?-Math.max(-a.vy,a.down)*1.58:a.vy*.92)*keep,-10,5.4);
        this.vx=clamp(a.vx*keep*.43,-3,3);
        this.vz=clamp(-this.vy*.19,-.96,1.18);
        this.omega=clamp(this.vx*.48,-1.6,1.6);
      }else if(a.mode==='touch'&&p.y-a.oy<-.11&&a.down*keep>1.55){
        this.vy=-Math.min(9,a.down*keep*1.52);
      }
      this.active=1.6;
    }
    slam(){
      this.launch=.235;this.active=1.8;
      this.vy=5.1;this.vx=-this.x*2.6;this.vz=-1.1;
      this.omega=this.cx<0?1.15:-1.15;
      this.first=false;
    }
    land(speed){
      if(speed<.62||this.age-this.lastHit<.145)return;
      this.lastHit=this.age;
      const k=clamp(speed/7,.1,1);
      this.preload=this.spread;
      this.peak=Math.max(this.preload,k);
      this.omega+=this.vx*.51;
      this.vz+=.62*k;
      // The foot stops first. The upper material keeps falling, displacing
      // mass laterally and towards the camera as the compression travels up.
      for(const b of this.gel.beads){
        const n=b.space,t=(b.y-this.low)/this.span;
        n.vy-=k*t*1.75;
        n.vx+=k*(b.x-this.cx)*(1-t)*1.65;
        n.vz+=k*(1-t)*1.8;
      }
      this.impact(k,this.cx+this.x);
      this.active=2.25;
    }
    deformation(){
      const time=this.age-this.lastHit;
      if(time<.16)return this.preload+(this.peak-this.preload)*compression(time,.5);
      // Stay on the board while the strain releases. The last few percent
      // of recovery overshoot slightly, without a second flight or slap.
      const u=clamp((time-.18-.175*this.peak)/(1.3+.48*this.peak),0,1);
      return this.peak*(1-smooth(u)-(this.slow?0:1.2*u**4*(1-u)));
    }
    integrate(dt,hand){
      const n=Math.ceil(dt/.007),h=dt/n;
      const grab=hand?.mode==='carry';
      const maxX=Math.max(.02,this.limit-pad-this.halfW*.95);
      for(let j=0;j<n;j++){
        this.age+=h;
        if(this.launch>0){
          this.launch-=h;
          if(this.launch<=0){this.vy=-7.4;this.vz=1.2;this.omega*=-1;}
        }
        if(grab){
          const target=clamp(hand.lift+(hand.y-hand.oy)*.95,0,this.maxLift);
          const side=clamp(hand.offset+(hand.x-hand.ox)*.85,-maxX-this.cx,maxX-this.cx);
          this.vy=spring(this.h,this.vy,target,930,49,h);
          this.vx=spring(this.x,this.vx,side,760,45,h);
        }else{
          this.vy-=14.2*h;
          this.vx*=Math.exp(-h*(this.h>.01?.85:11));
        }
        this.x+=this.vx*h;this.h+=this.vy*h;
        const wall=clamp(this.x+this.cx,-maxX,maxX)-this.cx;
        if(Math.abs(this.x-wall)>.0001){this.x=wall;this.vx*=-.24;}
        if(this.h>this.maxLift){this.h=this.maxLift;this.vy=Math.min(0,this.vy);}
        if(this.h<=0&&this.vy<0){
          const speed=grab&&hand.y-hand.oy+hand.lift<=0&&hand.down>1.4?
            Math.max(-this.vy,Math.min(10,1.58*hand.down)):-this.vy;
          this.h=0;this.land(speed);
          this.vy=0;
          if(grab)hand.down=0;
        }
        this.vz=spring(this.z,this.vz,grab?.115:-.075*this.h,38,8,h);
        this.z=clamp(this.z+this.vz*h,-.25,.24);
        this.omega=spring(this.roll,this.omega,grab?-.048*this.vx:0,77,9,h);
        this.roll=clamp(this.roll+h*this.omega,-.21,.21);
        if(this.h>.012&&this.peak){
          const release=Math.exp(-h*13);
          this.preload*=release;this.peak*=release;
        }
      }
      this.squash=this.deformation();
      this.spread=Math.max(0,this.squash);
    }
    project(dt,hand){
      const g=this.gel,grip=hand?.mode==='carry';
      const space=this.ceiling-this.floor-pad-this.h;
      const fall=clamp(this.h*2.7,0,1),loading=clamp(this.age*3,0,1);
      const time=this.age-this.lastHit;
      // Leave room for the gel's rounded edge and for a wide, hand-stretched
      // shape to keep expanding on impact.
      const edge=Math.min(this.limit-pad-.05,g.xx);
      const sx0=Math.min(1-.135*loading-.05*fall,(1-.12*loading)*edge/this.halfW);
      const sy0=Math.min(space/this.span,1+loading*(-.2+.125*fall));
      const width=Math.max(0,Math.min(1.52,.97*edge/this.halfW)-sx0);
      const height=Math.max(0,sy0-.17);
      this.sx=sx0+width*this.squash;
      this.sy=sy0-height*this.squash;
      this.sz=clamp(1/(this.sx*this.sy),.88,2.45);
      // Spread into the free space beside a throw at the edge of the board.
      const margin=Math.max(0,edge-this.halfW*this.sx);
      const center=clamp(this.cx+this.x,-margin,margin);
      const steps=Math.ceil(dt/.008),h=dt/steps;
      const c=Math.cos(this.roll),s=Math.sin(this.roll);
      let left=Infinity,right=-Infinity,foot=Infinity;
      for(const b of g.beads){
        const n=b.space,t=(b.y-this.low)/this.span,rx=b.x-this.cx;
        const strain=time<.16?this.preload+(this.peak-this.preload)*compression(time,t):this.squash;
        const flat=clamp(1-t*2.3,0,1)*loading*(1-fall);
        const drag=grip?(1-t)*.09*fall:0;
        // A set of damped local modes lets different parts of the mass
        // rebound at different times, including motion normal to the screen.
        for(let i=0;i<steps;i++){
          n.vx=spring(n.dx,n.vx,-this.vx*.024*(1-t),247,16,h);
          n.vy=spring(n.dy,n.vy,-drag-.018*this.vy*(1-t),200+115*t,17,h);
          n.vz=spring(n.dz,n.vz,-.041*this.vz+.088*flat,218,15,h);
          n.dx+=n.vx*h;n.dy+=n.vy*h;n.dz+=n.vz*h;
        }
        // The centre flows farther towards the viewer and away from them
        // than the rim does, producing a rounded footprint in perspective.
        const flow=strain*(1-(rx/this.halfW)**2);
        const depth=.32*(1-2*t)*flow;
        const side=rx*(sx0+width*strain)*(1+.056*flat+.13*flow)+n.dx;
        const rise=t*this.span*(sy0-height*strain)*(1-.43*flat)+n.dy;
        const Z=this.z+n.dz+depth+.16*rx*this.omega+.062*this.vy*(t-.5);
        const X=center+c*side-s*(rise-this.span*this.sy*.46);
        const Y=Math.max(0,this.h+rise+s*side);
        // Elevated eye, short perspective. Keep contact with the plane even
        // when a throw imparts velocity towards the viewer.
        const inv=6.4/(6.4-Z);
        n.x=clamp(X*inv,-edge,edge);
        n.y=clamp(this.floor+pad+Y*inv-.18*Z,g.cy-g.yy,g.cy+g.yy);
        n.z=Z;
        left=Math.min(left,n.x);right=Math.max(right,n.x);foot=Math.min(foot,n.y);
      }
      this.shadowX=(left+right)*.5+.055*this.h;
      this.shadowWidth=(right-left)*.5+.085;
      this.clearance=Math.max(0,foot-pad-this.floor);
      // The projected density rises sharply as the sheet flattens.
      g.thickness=clamp(Math.sqrt(this.sz),.96,1.38)*(1-.49*this.spread);
      g.surfaceDirty=true;
    }
    step(held,dt,now){
      const moving=this.moveMaterial(held,dt);
      if(this.first){
        this.first=false;
        return true;
      }
      if(held.length||moving)this.active=Math.max(this.active,.66);
      if(this.active<=0&&!this.squash)return false;
      this.active-=dt;
      this.measure();
      const hand=held.length===1?held[0].handle:null;
      this.integrate(dt,hand);
      this.project(dt,hand);
      return true;
    }
  };
})();
