'use strict';
// The ribbon, bag and stick are scenery. Each pearl owns its fracture pattern,
// layer timer, spring and (once exposed) its own small particle simulation.
window.PearlTray=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
  const circle=(ctx,x,y,r,fill)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();
  };
  // A shallow pressure well has a concave centre and a rounded lip. Bake
  // its normal response once, then let the spring set its radius and depth.
  let dimple;
  function well(){
    if(dimple)return dimple;
    const size=144;
    dimple=document.createElement('canvas');
    dimple.width=dimple.height=size;
    const ctx=dimple.getContext('2d'),pixels=ctx.createImageData(size,size),data=pixels.data;
    for(let i=0;i<size*size;i++){
      const x=(i%size+.5)*2/size-1,y=(Math.floor(i/size)+.5)*2/size-1,d=x*x+y*y;
      if(d>1)continue;
      const slope=4.05*Math.exp(-4.7*d)-.39*Math.exp(-32*(d-.71)**2);
      const z=1/Math.sqrt(1+d*slope*slope),nx=-x*slope*z,ny=-y*slope*z;
      const key=-.58*nx-.72*ny;
      const panel=Math.exp(-((nx+.49)**2*36+(ny+.48)**2*95));
      const rim=Math.exp(-((nx-.56)**2*150+(ny+.16)**2*24));
      const value=(.61*key-.16*Math.exp(-3*d)+.87*panel+.39*rim)*Math.min(1,6*(1-d));
      data[i*4]=value>0?255:47;data[i*4+1]=value>0?247:19;data[i*4+2]=value>0?231:55;
      data[i*4+3]=Math.abs(value)*231;
    }
    ctx.putImageData(pixels,0,0);
    return dimple;
  }
  function fractures(x,y){
    const rays=[new Path2D(),new Path2D(),new Path2D()];
    const contour=[];
    const spin=Math.random()*tau;
    for(let k=0;k<6;k++){
      let a=spin+(k+.42*Math.random())*tau/6, u=x,v=y;
      for(const ray of rays){
        ray.moveTo(u,v);
        for(let j=0;j<4;j++){
          const t=a+(Math.random()-.5)*1.28;
          u+=Math.cos(t)*.112;v+=Math.sin(t)*.112;
          ray.lineTo(u,v);
          if(j===1){
            ray.lineTo(u+.135*Math.cos(t+1),v+.135*Math.sin(t+1));
            ray.moveTo(u,v);
          }
        }
        a+=(Math.random()-.5)*.54;
      }
    }
    for(let k=0;k<26;k++){
      const a=spin+(k+.4*Math.random())*tau/26,r=.87+.2*Math.random();
      contour.push([r*Math.cos(a),r*Math.sin(a),.91+.2*Math.random()]);
    }
    return {x,y,rays,contour,stage:1};
  }
  // Every segment has an outer and inner lip. Project the wall between the
  // two loops and light each face from the same upper-left softbox.
  function crossSection(ctx,b,layer){
    const m=b.mark,large=b.depth===2;
    const r=large?(layer===1 ? .769 : .55):.487;
    const x=m.x*(large ? .27 : .8),y=m.y*(large ? .27 : .8);
    const scale=1-.125/r;
    ctx.save();ctx.translate(x,y);
    const wall=m.contour.map(([a,c,jitter])=>{
      const u=a*r*(layer===1?1:jitter),v=c*r*(layer===1?1:jitter);
      return {u,v,x:u*scale+.012-x*.09,y:v*scale+.014-y*.09};
    });
    const floor=new Path2D(),lip=new Path2D();
    for(const p of wall){floor.lineTo(p.x,p.y);lip.lineTo(p.u,p.v);}
    floor.closePath();lip.closePath();
    const light=ctx.createRadialGradient(-.28-x,-.3-y,0,-x,-y,1);
    light.addColorStop(0,'#fffaed');light.addColorStop(.27,b.core);
    light.addColorStop(.64,layer===1?b.color:b.core);light.addColorStop(1,b.chip);
    ctx.fillStyle=light;ctx.fill(lip);
    ctx.strokeStyle='#fff6e6b8';ctx.lineWidth=.03;ctx.stroke(lip);
    for(let j=0;j<wall.length;j++){
      const a=wall[j],c=wall[(j+1)%wall.length],dx=c.u-a.u,dy=c.v-a.v;
      const lit=(.53*dy-.73*dx)/Math.hypot(dx,dy);
      ctx.beginPath();ctx.moveTo(a.u,a.v);ctx.lineTo(c.u,c.v);
      ctx.lineTo(c.x,c.y);ctx.lineTo(a.x,a.y);ctx.closePath();
      ctx.fillStyle=layer===1?b.color:b.core;ctx.fill();
      ctx.fillStyle=lit>0?'#fffbec':'#411930';ctx.globalAlpha=.12+Math.abs(lit)*(lit>0 ? .84 : .54);
      ctx.fill();ctx.globalAlpha=1;
    }
    ctx.clip(floor);
    const shade=ctx.createRadialGradient(.036,.061,0,0,0,r-.072);
    shade.addColorStop(0,'#47214000');shade.addColorStop(.49,'#5220420f');
    shade.addColorStop(.81,'#59203c44');shade.addColorStop(1,'#471730a3');
    ctx.fillStyle=shade;ctx.fill(floor);
    ctx.strokeStyle='#421d344d';ctx.lineWidth=.046;ctx.stroke(floor);
    ctx.restore();
  }
  // Unit radius, with canvas y pointing down. Clip even the hairline glints
  // to this shell, including when two neighbouring balls touch.
  function wax(ctx,b){
    const m=b.mark;
    ctx.beginPath();ctx.arc(0,0,.985,0,tau);ctx.clip();
    ctx.lineJoin=ctx.lineCap='round';
    const pressure=clamp(b.compression,0,1);
    if(pressure>.01){
      const r=.46+.51*pressure;
      ctx.globalAlpha=pressure;
      ctx.drawImage(well(),b.dx-r,b.dy-r,2*r,2*r);
      ctx.globalAlpha=1;
    }
    for(let i=0;i<m.stage;i++){
      const width=(.035-.0085*i)*(1+pressure*.48);
      ctx.strokeStyle='#3d1328bd';ctx.lineWidth=width;ctx.stroke(m.rays[i]);
      ctx.save();ctx.translate(.41*width,.55*width);
      ctx.strokeStyle='#fffbe6d9';ctx.lineWidth=width*.56;ctx.stroke(m.rays[i]);
      ctx.restore();
    }
    for(let i=1;i<=b.depth;i++)crossSection(ctx,b,i);
  }
  // Trace the tapered, rounded film mesh in projection. Only the grazing
  // reflections are opaque, with narrow curved streaks along the folds.
  function bagLights(){
    const c=document.createElement('canvas');c.width=c.height=768;
    const ctx=c.getContext('2d'),u=c.width/2.68;
    ctx.setTransform(u,0,0,u,c.width/2,c.height/2+.24*u);
    const rim=new Path2D();
    const sp=t=>Math.sign(t)*Math.abs(t)**.68;
    for(let j=0;j<=120;j++){
      const a=tau*j/120,k=sp(Math.sin(a));
      rim.lineTo(.953*sp(Math.cos(a))*(1-.24*k),-.055-.826*k);
    }
    rim.closePath();ctx.clip(rim);
    const glow=ctx.createLinearGradient(-.99,0,.99,0);
    for(const [t,v] of [[0,'#d3fcffab'],[.06,'#dbf9ff22'],[.13,'#fffdfa00'],
      [.84,'#b3e9ff00'],[.97,'#b5faff33'],[1,'#c4faff8a']])glow.addColorStop(t,v);
    ctx.fillStyle=glow;ctx.fill(rim);
    ctx.strokeStyle='#edffff85';ctx.lineWidth=.016;ctx.stroke(rim);
    ctx.strokeStyle='#9be0fe4e';ctx.lineWidth=.037;ctx.stroke(rim);
    const shine=ctx.createLinearGradient(0,-.87,0,.76);
    for(const [t,v] of [[0,.23],[.21,.67],[.39,.05],[.48,.55],[.67,.07],[.9,.42],[1,.09]])
      shine.addColorStop(t,'rgba(255,255,255,'+v+')');
    ctx.fillStyle=shine;
    for(const k of [1,-1]){
      ctx.save();ctx.scale(k,1);
      ctx.fill(new Path2D('M.21 -.813 Q.848 -.55 .987 .158 Q.895 -.438 .21 -.813'));
      ctx.fill(new Path2D('M.13 -.804 Q.52 -.593 .719 -.255 Q.485 -.587 .13 -.804'));
      ctx.fill(new Path2D('M.226 -.804 Q.599 -.59 .794 -.3 Q.565 -.664 .226 -.804'));
      ctx.fill(new Path2D('M.99 -.073 Q1.075 .46 .727 .632 Q1.104 .485 .99 -.073'));
      ctx.fill(new Path2D('M.21 .742 Q.871 .718 .98 .432 Q.828 .72 .21 .742'));
      ctx.restore();
    }
    // Let the knotted ribbon occlude the plastic at the neck.
    ctx.globalCompositeOperation='destination-out';
    const cut=ctx.createLinearGradient(0,-.86,0,-.71);
    cut.addColorStop(0,'#fff');cut.addColorStop(.45,'#fff');cut.addColorStop(1,'#fff0');
    ctx.fillStyle=cut;ctx.fillRect(-1,-1,2,.34);
    return {front:c,rim};
  }
  let highlights;
  // World y is height, z points out of the bag, towards the viewer. Keep
  // each gel in its own local coordinates while the centre travels in 3D.
  const depthSlope=.213, perspective=z=>1+z*.105;
  function project(b){
    const f=b.free;
    f.scale=perspective(f.z);
    b.x=f.x*f.scale;b.y=f.y-depthSlope*f.z;
  }
  function detach(b,z){
    if(!b.free)b.free={
      x:b.x/perspective(z),y:b.y+depthSlope*z,z,scale:perspective(z),
      vx:0,vy:0,vz:0,roll:0,kick:false,r:b.r*.84
    };
    return b.free;
  }
  function groundShade(ctx,b,floor){
    const f=b.free,r=f.r*f.scale,h=Math.max(0,f.y-floor-f.r);
    ctx.save();
    ctx.translate(b.x+.067*h,-floor+depthSlope*f.z);
    ctx.scale((1.27+r*.3+.36*h+.15*Math.max(0,b.compression))*r,(.33+.23*h)*r);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#562239ab');shade.addColorStop(.5,'#61273859');shade.addColorStop(1,'#70402500');
    ctx.globalAlpha=.85/(1+4.5*h);
    circle(ctx,0,0,1,shade);ctx.restore();
  }
  // Short substeps keep even a fast downward flick from crossing another
  // soft ball between frames. A held ball is driven by the finger.
  function separate(a,b){
    const p=a.free,q=b.free,dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
    const r=p.r+q.r,d2=dx*dx+dy*dy+dz*dz;
    if(d2>=r*r)return;
    const dist=Math.sqrt(d2),inv=dist>1e-6?1/dist:0;
    const x=inv?dx*inv:1,y=dy*inv,z=dz*inv;
    const ia=a.hands.length?0:1,ib=b.hands.length?0:1;
    if(!ia&&!ib)return;
    const correction=(r-dist)*.77/(ia+ib);
    p.x-=x*correction*ia;p.y-=y*correction*ia;p.z-=z*correction*ia;
    q.x+=x*correction*ib;q.y+=y*correction*ib;q.z+=z*correction*ib;
    const closing=(p.vx-q.vx)*x+(p.vy-q.vy)*y+(p.vz-q.vz)*z;
    if(closing<=0)return;
    const impulse=Math.min(6,closing*1.24)/(ia+ib);
    p.vx-=x*impulse*ia;p.vy-=y*impulse*ia;p.vz-=z*impulse*ia;
    q.vx+=x*impulse*ib;q.vy+=y*impulse*ib;q.vz+=z*impulse*ib;
    if(closing>1.1){
      a.velocity=Math.max(a.velocity,Math.min(18,impulse*5));
      b.velocity=Math.max(b.velocity,Math.min(18,impulse*5));
    }
  }
  class PearlTray{
    constructor(item,canvas,art,slow){
      this.ctx=canvas.getContext('2d');
      this.art=art;this.slow=slow;
      this.balls=item.pearls.map((p,index)=>({...p,index,home:p,free:null,swirl:index*2.4,depth:0,mark:null,gel:null,
        compression:0,velocity:0,hands:[],next:0}));
      this.total=this.balls.length;
      this.order=[...this.balls].sort((a,b)=>a.z-b.z);
      this.done=0;this.remaining=100;
      this.counts=[0,0,0];
      this.loose=[];this.awake=0;this.nextSound=0;this.empty=0;
      this.setTable(-.78,1.03);
      this.dirty=true;
    }
    setTable(floor,limit,onImpact){
      this.floor=floor;this.limit=limit;this.onImpact=onImpact;
      if(this.loose.length)this.awake=1;
    }
    slam(){
      for(const b of this.balls){
        if(!b.gel||b.hands.length)continue;
        if(!b.free)this.loose.push(b);
        const f=detach(b,.08*Math.sin(3.6*b.index));
        const target=.91+.17*Math.sin(b.index*1.71);
        f.vy=Math.sqrt(Math.max(.36,36*(target-f.y)));
        f.vx=Math.cos(3.53*b.index)*1.19-f.x*.44;
        f.vz=1.51*Math.sin(2.31*b.index+.3)-f.z*2;
        f.kick=true;b.velocity=-5;
      }
      this.awake=3;this.dirty=true;
    }
    // A short drag only kneads. Pull clear of the socket to pick up the
    // centre of mass. A two-finger grip always stretches the same filling.
    guide(b,dt){
      if(b.hands.length!==1)return;
      const p=b.hands[0];
      const dx=p.x-p.sx,dy=p.y-p.sy;
      if(!p.haul&&Math.abs(dy)<.66*b.r&&Math.hypot(dx,dy)<1.56*b.r)return;
      if(!b.free)this.loose.push(b);
      const f=detach(b,.18+.045*Math.sin(2.71*b.index));
      p.haul=true;this.awake=2.4;
      const x=clamp((p.bx+.91*dx)/f.scale,-this.limit+f.r,this.limit-f.r);
      const y=clamp(p.by+.91*dy+depthSlope*f.z,this.floor+f.r,1.32-f.r);
      const gain=1-Math.exp(-dt*42);
      const ax=(x-f.x)*gain,ay=(y-f.y)*gain,t=1-Math.exp(-dt*26);
      // Finger velocity, including the last sample of a fast drag between
      // two RAF ticks, supplies release momentum instead of a fixed bounce.
      f.vx+=(clamp(ax/dt,-5,5)-f.vx)*t;
      f.vy+=(clamp(ay/dt,-9,6)-f.vy)*t;
      f.x+=ax;f.y+=ay;f.vz=0;
      project(b);
    }
    fly(dt,now){
      if(!this.loose.length||this.awake<=0)return false;
      const loose=this.loose;
      this.awake-=dt;
      const steps=Math.ceil(dt*120),h=dt/steps;
      let impact=0,at=0;
      for(let k=0;k<steps;k++){
        for(const b of loose){
          if(b.hands.length)continue;
          const f=b.free;
          f.vy-=18*h;
          if(f.kick&&f.vy<=0){f.vy=-5.35;f.kick=false;}
          const rolling=f.y<=this.floor+f.r+.008;
          const friction=Math.exp(-h*(rolling?6.5:.49));
          f.vx*=friction;f.vz*=friction;
          f.x+=h*f.vx;f.y+=h*f.vy;f.z+=h*f.vz;
          f.roll+=h*f.vx*(rolling?1:.34)/f.r;
        }
        for(let i=0;i<loose.length;i++)for(let j=0;j<i;j++)separate(loose[i],loose[j]);
        for(const b of loose){
          if(b.hands.length)continue;
          const f=b.free;
          const side=this.limit/perspective(f.z)-f.r-.025;
          if(Math.abs(f.x)>side){f.x=clamp(f.x,-side,side);if(f.x*f.vx>0)f.vx*=-.54;}
          // Keep the near and far edges inside the ellipse of the board.
          // A tighter front-to-back span lets a large batch pile in layers.
          const reach=(this.total===4?.16:.275)*Math.sqrt(Math.max(.28,1-(f.x/this.limit)**2));
          if(Math.abs(f.z)>reach){f.z=clamp(f.z,-reach,reach);if(f.z*f.vz>0)f.vz*=-.43;}
          if(f.y>1.32-f.r){f.y=1.32-f.r;f.vy=Math.min(0,-f.vy*.32);}
          if(f.y<=this.floor+f.r){
            f.y=this.floor+f.r;
            if(f.vy<-.88){
              const v=-f.vy;
              if(v>impact){impact=v;at=f.x;}
              b.velocity=Math.max(b.velocity,Math.min(52,6.6*v)*(this.slow?.62:1));
              f.vy=v*(this.slow?.18:.32);
              f.vx+=.08*v*Math.sin(3.1+b.index*2.4);
            }else f.vy=Math.max(0,f.vy);
          }
        }
      }
      for(const b of loose)project(b);
      if(impact>1.05&&now>=this.nextSound){
        this.onImpact?.(Math.min(1,impact/7.6),at);
        this.nextSound=now+90;
      }
      return true;
    }
    resize(size){
      const canvas=this.ctx.canvas;
      if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
      this.unit=size/2.68;
      for(const b of this.balls)if(b.gel)this.sizeGel(b);
      this.dirty=true;
    }
    sizeGel(b){
      const h=b.gel.half;
      b.gel.resize(h,h,Math.min(256,2*h*b.r*this.unit),1,null,104);
    }
    round(){
      this.loose=[];this.awake=0;this.empty=0;
      for(const b of this.balls)if(b.gel){
        b.x=b.home.x;b.y=b.home.y;b.free=null;b.velocity=b.compression=0;
        b.hands=[];b.gel.make();this.sizeGel(b);
      }
      this.dirty=true;
    }
    pick(pt){
      let nearest,score=Infinity;
      for(const b of this.balls){
        const r=b.r*(b.free?.scale??1);
        const x=(pt.x-b.x)/r,y=(pt.y-b.y)/r,d=x*x+y*y;
        const inside=b.gel?b.gel.hit(x,y):d<=1;
        // A stretched end outside the cluster is still touchable. At a
        // shared boundary the closest ball wins over an adjacent strand.
        if(!inside&&d>1.16**2)continue;
        // Preserve access to unbroken centres behind a settled pearl, and
        // favour the frontmost gel at a shared edge of a loose pile.
        const cost=d+(inside?0:1.35)-(b.free?.z??0)*.23-(!b.gel&&d<.37?.55:0);
        if(cost<score){nearest=b;score=cost;}
      }
      return nearest;
    }
    grip(p,light){
      const b=p.ball;
      p.soft=true;
      const r=b.r*(b.free?.scale??1);
      p.gx=clamp((p.x-b.x)/r,-1.5,1.5);p.gy=clamp((p.y-b.y)/r,-1.5,1.5);
      p.grip={x:p.gx,y:p.gy};
      b.gel.grab(p.grip,light);
      p.sx=p.x;p.sy=p.y;p.bx=b.x;p.by=b.y;p.haul=false;
      if(b.free){
        b.free.vx=b.free.vy=b.free.vz=0;b.free.kick=false;
        this.awake=2.4;
      }
    }
    start(p,now){
      const b=p.ball;
      b.hands.push(p);
      if(b.gel){
        this.grip(p,false);
        CrispAudio.squish(.44,b.x);
      }else{
        if(b.hands.length===1){
          const dx=(p.x-b.x)/b.r,dy=(b.y-p.y)/b.r;
          const scale=Math.min(1,.49/Math.max(.001,Math.hypot(dx,dy)));
          b.dx=dx*scale;b.dy=dy*scale;
          if(!b.mark)b.mark=fractures(dx*scale,dy*scale);
          b.start=now;b.next=0;b.charge=0;
        }
        CrispAudio.fissure(1,b.x);
      }
      b.velocity=3;
      this.dirty=true;
    }
    end(p,cancel){
      const b=p.ball;
      if(b.gel&&!cancel){
        if(p.x!==p.prevX||p.y!==p.prevY)this.guide(b,1/60);
        this.moveGrip(p);
        if(b.gel.move(b.hands.map(t=>t.grip),.006))b.gel.draw();
        if(Math.hypot(p.x-p.sx,p.y-p.sy)>.06)CrispAudio.squish(.41,b.x,true);
      }
      b.hands.splice(b.hands.indexOf(p),1);
      if(!b.hands.length){
        b.gel?.release();b.velocity=-1.8;
        if(b.free){
          if(cancel)b.free.vx=b.free.vy=b.free.vz=0;
          this.awake=2.4;
        }
      }else if(b.free){
        const hand=b.hands[0];
        hand.sx=hand.x;hand.sy=hand.y;hand.bx=b.x;hand.by=b.y;
        hand.gx=hand.grip.x;hand.gy=hand.grip.y;
      }
      this.dirty=true;
    }
    moveGrip(p){
      const b=p.ball,r=b.r*(b.free?.scale??1);
      p.prevX=p.x;p.prevY=p.y;
      p.grip.x=p.haul?p.gx+clamp(.13*(p.x-p.sx)/r,-.36,.36):(p.x-b.x)/r;
      p.grip.y=p.haul?p.gy+clamp(.13*(p.y-p.sy)/r,-.36,.36):(p.y-b.y)/r;
      return p.grip;
    }
    peel(b,now,onPeel){
      const elapsed=now-b.start;
      const finger=b.hands[0];
      const x=(finger.x-b.x)/b.r,y=(b.y-finger.y)/b.r;
      const reach=Math.min(1,.52/Math.max(.001,Math.hypot(x,y)));
      b.dx+=.34*(x*reach-b.dx);b.dy+=.34*(y*reach-b.dy);
      const pressure=Math.max(0,...b.hands.map(p=>p.pressure-p.beginForce));
      b.charge=Math.max(b.charge,Math.min(1,elapsed/335+pressure*1.55+(b.hands.length>1?.26:0)));
      const stage=b.charge<.34?1:b.charge<.7?2:3;
      if(b.mark.stage<stage){
        b.mark.stage=stage;CrispAudio.fissure(stage,b.x);
      }
      if(elapsed<116||b.charge<1||now<b.next)return;
      this.counts[b.depth]++;
      b.depth++;
      this.remaining=Math.round(100*(1-this.counts.reduce((a,c)=>a+c,0)/(3*this.total)));
      b.next=now+214;b.velocity=-4.9;
      if(b.depth===3){
        b.gel=new Slime(document.createElement('canvas'),null,b,null,.24,.8,this.slow);
        this.sizeGel(b);
        for(const p of b.hands)this.grip(p,true);
        this.done++;
      }
      onPeel(b);
    }
    update(now,dt,onPeel){
      for(const b of this.balls)if(b.gel&&b.hands.length)this.guide(b,dt);
      let moving=this.fly(dt,now);
      if(this.loose.length===this.total&&this.empty<1){
        this.empty=Math.min(1,this.empty+dt*3.4);moving=true;
      }
      for(const b of this.balls){
        if(b.hands.length&&!b.gel)this.peel(b,now,onPeel);
        if(b.gel&&b.gel.move(b.hands.map(p=>this.moveGrip(p)),dt)){
          b.gel.draw();moving=true;
        }
        if(!b.hands.length&&!b.velocity&&!b.compression)continue;
        const target=b.hands.length?(b.gel ? .14 : .18+.82*b.charge):0;
        const steps=Math.ceil(dt/.008),h=dt/steps;
        for(let i=0;i<steps;i++){
          b.velocity+=((target-b.compression)*456-b.velocity*(this.slow?39:23))*h;
          b.compression+=b.velocity*h;
        }
        if(Math.abs(target-b.compression)<.001&&Math.abs(b.velocity)<.01){
          b.compression=target;b.velocity=0;
        }
        moving=true;
      }
      this.dirty=this.dirty||moving;
      return moving;
    }
    paintBall(b,ready){
      const ctx=this.ctx;
      ctx.save();ctx.translate(b.x,-b.y);
      if(b.free){
        const f=b.free;
        const contact=clamp(1-(f.y-this.floor-f.r)/(f.r*.83),0,1);
        const stretch=clamp(Math.abs(f.vy)*.014,0,.1)*(1-contact);
        ctx.translate(0,contact*f.r*.19*b.compression);
        ctx.scale(f.scale*(1-.51*stretch),f.scale*(1+stretch));
        ctx.rotate(.195*Math.sin(f.roll)+clamp(f.vx*.029,-.12,.12));
      }
      ctx.scale(b.r*(1+.085*b.compression),b.r*(1-.19*b.compression));
      // Shade only surfaces already behind this sphere. No halo in the air.
      const shade=ctx.createRadialGradient(.07,.14,.52,.065,.124,1.24);
      shade.addColorStop(0,'#3d183780');shade.addColorStop(.55,'#41143564');
      shade.addColorStop(.8,'#50223f26');shade.addColorStop(1,'#57254900');
      ctx.globalCompositeOperation='source-atop';
      circle(ctx,.065,.124,1.24,shade);
      ctx.globalCompositeOperation='source-over';
      if(b.gel){
        const h=b.gel.half;
        ctx.drawImage(b.gel.canvas,-h,-h,2*h,2*h);
      }else{
        if(ready){
          const cell=this.total===4?192:128,cols=768/cell;
          ctx.drawImage(this.art,b.index%cols*cell,1536+Math.floor(b.index/cols)*cell,cell,cell,
            -1.06,-1.06,2.12,2.12);
        }else{
          const g=ctx.createRadialGradient(-.46,-.5,.05,-.15,-.2,1.12);
          g.addColorStop(0,'white');g.addColorStop(.32,b.color);g.addColorStop(1,b.chip);
          circle(ctx,0,0,1,g);
        }
        if(b.mark)wax(ctx,b);
      }
      ctx.restore();
    }
    draw(scale){
      const ctx=this.ctx,n=ctx.canvas.width,u=this.unit*scale;
      const ready=this.art.complete&&this.art.naturalWidth>0;
      ctx.clearRect(0,0,n,n);
      ctx.save();ctx.translate(n/2,n/2+.24*u);ctx.scale(u,u);
      // The top two square layers carry the packaging. The remaining cells
      // contain isolated, shaded shells with their own individual printing.
      ctx.save();
      ctx.globalAlpha=1-this.empty;
      if(!this.slow)ctx.translate(0,-.23*this.empty*this.empty);
      if(this.total!==4){
        highlights??=bagLights();
        const tint=ctx.createRadialGradient(0,-.007,.4,0,-.007,1);
        tint.addColorStop(0,'#68456775');tint.addColorStop(.55,'#80658a32');tint.addColorStop(1,'#fff4e81f');
        ctx.fillStyle=tint;ctx.fill(highlights.rim);
      }
      if(ready){
        ctx.drawImage(this.art,0,0,768,768,-1.34,-1.58,2.68,2.68);
        if(this.total===4&&this.balls[3].free){
          // The tiny sugar bead on the top hawthorn leaves with the fruit.
          ctx.clearRect(.84,-1.24,.13,.11);
        }
      }
      for(const b of this.order)if(!b.free&&!b.hands.length)this.paintBall(b,ready);
      for(const b of this.order)if(!b.free&&b.hands.length)this.paintBall(b,ready);
      if(ready)ctx.drawImage(this.art,0,768,768,768,-1.34,-1.58,2.68,2.68);
      if(this.total!==4)ctx.drawImage(highlights.front,-1.34,-1.58,2.68,2.68);
      ctx.restore();
      if(this.loose.length){
        for(const b of this.loose)groundShade(ctx,b,this.floor);
        this.loose.sort((a,b)=>a.hands.length-b.hands.length||a.free.z-b.free.z);
        for(const b of this.loose)this.paintBall(b,ready);
      }
      ctx.restore();this.dirty=false;
    }
  }
  return PearlTray;
})();
