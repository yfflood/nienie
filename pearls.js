'use strict';
// The ribbon, bag and stick are scenery. Each pearl owns its fracture pattern,
// layer timer, spring and (once exposed) its own small particle simulation.
window.PearlTray=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
  const circle=(ctx,x,y,r,fill)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();
  };
  function fractures(x,y){
    const rays=[new Path2D(),new Path2D(),new Path2D()];
    const edges=[new Path2D(),new Path2D()];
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
    for(const [i,path] of edges.entries()){
      for(let k=0;k<27;k++){
        const a=spin+k*tau/27,r=.38+.29*i+.14*Math.random();
        const u=x*(1-i*.58)+r*Math.cos(a),v=y*(1-i*.58)+r*Math.sin(a);
        if(k)path.lineTo(u,v);else path.moveTo(u,v);
      }
      path.closePath();
    }
    return {x,y,rays,edges,stage:1};
  }
  // Unit radius, with canvas y pointing down. Clip even the hairline glints
  // to this shell, including when two neighbouring balls touch.
  function wax(ctx,b){
    const m=b.mark;
    ctx.beginPath();ctx.arc(0,0,.985,0,tau);ctx.clip();
    ctx.lineJoin=ctx.lineCap='round';
    const etch=(path,width)=>{
      ctx.strokeStyle='#492138c9';ctx.lineWidth=width;ctx.stroke(path);
      ctx.save();ctx.translate(-.018,-.023);
      ctx.strokeStyle='#fffce9';ctx.lineWidth=width*.53;ctx.stroke(path);ctx.restore();
    };
    if(b.depth){
      const opening=m.edges[b.depth-1],g=ctx.createRadialGradient(-.29,-.32,0,0,0,.96);
      g.addColorStop(0,'#fff9d9');g.addColorStop(.44,b.depth===1?b.color:b.core);
      g.addColorStop(1,b.chip);
      ctx.fillStyle=g;ctx.fill(opening);etch(opening,.098);
    }
    for(let i=0;i<m.stage;i++)etch(m.rays[i],i===0?.056:.043);
  }
  class PearlTray{
    constructor(item,canvas,art,slow){
      this.ctx=canvas.getContext('2d');
      this.art=art;this.slow=slow;
      this.balls=item.pearls.map((p,index)=>({...p,index,swirl:index*2.4,depth:0,mark:null,gel:null,
        compression:0,velocity:0,hands:[],next:0}));
      this.total=this.balls.length;
      this.order=[...this.balls].sort((a,b)=>a.z-b.z);
      this.done=0;this.remaining=100;
      this.counts=[0,0,0];
      this.dirty=true;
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
      for(const b of this.balls)if(b.gel){
        b.hands=[];b.gel.make();this.sizeGel(b);
      }
      this.dirty=true;
    }
    pick(pt){
      let nearest,score=Infinity;
      for(const b of this.balls){
        const x=(pt.x-b.x)/b.r,y=(pt.y-b.y)/b.r,d=x*x+y*y;
        const inside=b.gel?b.gel.hit(x,y):d<=1;
        // A stretched end outside the cluster is still touchable. At a
        // shared boundary the closest ball wins over an adjacent strand.
        if(!inside&&d>1.16**2)continue;
        const cost=d+(inside?0:1.35);
        if(cost<score){nearest=b;score=cost;}
      }
      return nearest;
    }
    grip(p,light){
      const b=p.ball;
      p.soft=true;
      p.grip={x:clamp((p.x-b.x)/b.r,-1.5,1.5),y:clamp((p.y-b.y)/b.r,-1.5,1.5)};
      b.gel.grab(p.grip,light);
      p.sx=p.x;p.sy=p.y;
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
        this.moveGrip(p);
        if(b.gel.move(b.hands.map(t=>t.grip),.006))b.gel.draw();
        if(Math.hypot(p.x-p.sx,p.y-p.sy)>.06)CrispAudio.squish(.41,b.x,true);
      }
      b.hands.splice(b.hands.indexOf(p),1);
      if(!b.hands.length){
        b.gel?.release();b.velocity=-1.8;
      }
      this.dirty=true;
    }
    moveGrip(p){
      p.grip.x=(p.x-p.ball.x)/p.ball.r;
      p.grip.y=(p.y-p.ball.y)/p.ball.r;
      return p.grip;
    }
    peel(b,now,onPeel){
      const elapsed=now-b.start;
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
      let moving=false;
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
      ctx.scale(b.r*(1+.085*b.compression),b.r*(1-.19*b.compression));
      const shade=ctx.createRadialGradient(.02,.14,.36,.02,.14,1.085);
      shade.addColorStop(0,'#4618357a');shade.addColorStop(.72,'#49193939');shade.addColorStop(1,'#49193900');
      circle(ctx,.02,.14,1.085,shade);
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
      if(ready)ctx.drawImage(this.art,0,0,768,768,-1.34,-1.58,2.68,2.68);
      for(const b of this.order)if(!b.hands.length)this.paintBall(b,ready);
      for(const b of this.order)if(b.hands.length)this.paintBall(b,ready);
      if(ready)ctx.drawImage(this.art,0,768,768,768,-1.34,-1.58,2.68,2.68);
      ctx.restore();this.dirty=false;
    }
  }
  return PearlTray;
})();
