'use strict';
// Only parts labelled by the model can leave their sockets. The same
// projection determines which face the finger touches after a rotation.
window.PickApart=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const sprites=new Map();
  function pieceImage(id,b,keys){
    const key=keys?'key'+b.index:'corn'+b.color;
    if(sprites.has(key))return sprites.get(key);
    const part=b.home.part;
    // Render a front-facing version of the original rounded part once.
    // Its resting and airborne shadows are applied separately by the tray.
    const k=.985/Math.max(part.rx,part.ry);
    const m={...part,x:0,y:.24,z:0,rx:k*part.rx,ry:k*part.ry,rz:k*part.rz,
      rzAngle:0,ryAngle:0,rxAngle:keys?.12:.09,detail:22,body:false,socket:null};
    const projection=new ToyProjection(SugarToy.buildMesh(id,[m]));
    const tile=document.createElement('canvas');tile.width=tile.height=208;
    const ctx=tile.getContext('2d');
    projection.fallback(ctx,id);
    if(keys){
      ctx.setTransform(208/2.68,0,0,208/2.68,104,104);
      CalculatorToy.drawKey(ctx,part.legend,0,-.07,.96);
    }
    sprites.set(key,tile);
    return tile;
  }
  return class PickApart{
    constructor(id,renderer,notify){
      this.id=id;this.keys=Mochi.flavors[id].detachable==='keys';
      this.notify=notify;this.removed=[];this.readout='';this.dirty=true;
      const source=SugarToy.buildMesh(id);
      this.mesh={...source,indices:source.indices.slice()};
      this.projection=new ToyProjection(this.mesh);
      this.slots=new Int16Array(source.indices.length/3).fill(-1);
      this.parts=source.sockets.map(({part,first,count},index)=>{
        this.slots.fill(index,first/3,(first+count)/3);
        const {x,y,z,color}=part;
        const chip=this.keys?['#aa7bf4','#ff8d80','#54c6c7','#ffaf57'][index%4]:'#ffad17';
        const core=this.keys?['#ebd6ff','#ffddd3','#c3fff3','#fff1b3'][index%4]:'#fff1a3';
        return {x,y,z,part,color,chip,core,r:this.keys?.15:.113};
      });
      this.attach(renderer);
    }
    attach(renderer){
      this.renderer=renderer;renderer.choose(this.id);
      for(const slot of this.removed)renderer.takeOut?.(this.mesh,slot);
      this.dirty=true;
    }
    orient(m,balls){
      this.pose=m;
      this.projection.setView(m);
      for(const b of balls)if(!b.free)Object.assign(b,this.projection.project(b.home));
      this.dirty=true;
    }
    first(balls){
      if(this.overhead)return balls.find(b=>b.free&&!b.gel)??balls.find(b=>b.free);
      // Spacebar targets a visible, still seated piece, never a hidden row.
      const {triangle,depth}=this.projection;
      let best=Infinity,found;
      for(let k=0;k<depth.length;k++)if(depth[k]>-Infinity){
        const i=this.slots[triangle[k]/3],d=(k%256-128)**2+((k>>8)-141)**2;
        if(i>=0&&d<best){found=balls[i];best=d;}
      }
      return found??balls.find(b=>!b.gel&&!b.merged)??balls.find(b=>!b.merged);
    }
    pick(pt,balls){
      // Test the loose objects in reverse draw order, then the closest
      // visible triangle of the parent. Empty wells stay empty on a retap.
      let best=-Infinity,found;
      for(const b of balls)if(b.free){
        const f=b.free,r=b.r*f.scale;
        const dx=(pt.x-b.x)/(r*f.sx),dy=(pt.y-b.y)/(r*f.screenY);
        const d=dx*dx+dy*dy;
        if(b.gel?!b.gel.hit(dx,dy):this.keys?
          Math.abs(dx)>1.02||Math.abs(dy)>.89:d>1.03)continue;
        const score=b.hands.length*3+f.z-.014*d;
        if(score>best){found=b;best=score;}
      }
      // A kernel or key falling past the next target must not steal a
      // quick second tap. Seated parts take precedence only during flight.
      if(found&&(this.overhead||found.hands.length||Math.abs(found.free.vy)<.16))return found;
      if(this.overhead){
        // On a full cob the gutters are only a few pixels. Credit the
        // nearest occupied cell without borrowing a neighbouring piece.
        for(const b of balls)if(b.free&&Math.max(Math.abs(pt.x-b.x),Math.abs(pt.y-b.y))<1.25*b.r)return b;
        return;
      }
      const x=Math.floor((pt.x+1.25)*102.4),y=Math.floor((1.6-pt.y)*102.4);
      if(x<0||x>=256||y<0||y>=256)return found;
      const {triangle,depth}=this.projection,k=x+256*y;
      if(depth[k]===-Infinity)return found;
      const i=this.slots[triangle[k]/3];
      if(i>=0&&!balls[i].free)return balls[i];
      return found;
    }
    take(b){
      const {first,count}=this.mesh.sockets[b.index];
      this.mesh.indices.fill(0,first,first+count);
      this.renderer.takeOut?.(this.mesh,b.index);
      this.removed.push(b.index);
      if(this.keys)this.readout=(this.readout+b.home.part.legend).slice(-6);
      this.projection.setView(this.pose);
      this.dirty=true;
      this.notify(this,b);
    }
    track(p,now){
      // Estimate the actual stroke, independent of rendering speed and of
      // how far the sprite still has to catch up with the finger.
      const dx=p.x-p.lastX,dy=p.y-p.lastY;
      if(Math.hypot(dx,dy)<.002)return;
      const dt=clamp((now-p.motionTime)/1000,.007,.1),gain=1-Math.exp(-dt*32);
      if(now-p.motionTime>90)p.speedX=p.speedY=0;
      p.speedX+=(clamp(dx/dt,-8,8)-p.speedX)*gain;
      p.speedY+=(clamp(dy/dt,-8,8)-p.speedY)*gain;
      p.motionTime=now;p.lastX=p.x;p.lastY=p.y;
      if(Math.hypot(p.x-p.sx,p.y-p.sy)>.042)p.pulled=true;
    }
    carry(b,now,dt,tray,release=false){
      const p=b.hands[0],f=b.free;
      this.track(p,now);
      if(!p.pulled&&!p.haul)return;
      const x=p.bx+p.x-p.sx,y=p.by+p.y-p.sy;
      const gain=release?1:1-Math.exp(-dt*63);
      if(this.overhead){
        const side=1.03-b.r,depth=.96-b.r;
        b.x=f.x+=(clamp(x,-side,side)-f.x)*gain;
        b.y=f.y+=(clamp(y,.24-depth,.24+depth)-f.y)*gain;
      }else{
        // Invert the tabletop projection at the grasped point. Pulling
        // above the far rim adds height, not extra travel into the table.
        const rest=tray.floor+f.r;
        const depth=tray.desk.depth-f.length*.65;
        const onDesk=clamp((rest-y)/f.slope,-depth,depth);
        // High lifts keep their original row. A drop from the air shouldn't
        // always land at the back of the desk, on top of the next socket.
        const lift=clamp((y-tray.floor-tray.desk.halfDepth-.025)/.35,0,1);
        const z=onDesk+(p.startZ-onDesk)*lift*lift*(3-2*lift);
        f.z+=(z-f.z)*gain;
        f.scale=tray.desk.scale(f.z);
        const limit=tray.reach.side-.65*f.width;
        const contact=rest-f.slope*f.z;
        const hover=release?0:.026;
        b.x+=(clamp(x,-limit,limit)-b.x)*gain;
        b.y+=(clamp(y,contact,tray.reach.top-.65*f.r)+hover-b.y)*gain;
        f.x=b.x/f.scale;f.y=b.y+f.slope*f.z;
      }
      f.vx=f.vy=f.vz=0;
      if(!release)return;
      // Static friction holds a deliberate placement. Only the last quick
      // part of a flick can become sliding momentum.
      const keep=clamp(1-(now-p.motionTime-16)/66,0,1);
      const speed=Math.hypot(p.speedX,p.speedY);
      const impulse=keep*Math.min(.61,3.3/Math.max(.01,speed))*clamp((speed-1.15)/1.4,0,1);
      f.vx=p.speedX*impulse/f.scale;
      if(this.overhead)f.vy=p.speedY*impulse;
      else if(f.y>tray.floor+f.r+.015)f.vy=p.speedY*impulse;
      else f.vz=-p.speedY*impulse/f.slope;
    }
    draw(){
      if(!this.dirty||this.overhead)return;
      const expression=this.readout?'readout'+this.readout:'smile';
      this.renderer.draw({view:this.pose,expression,projection:this.projection});
      this.dirty=false;
    }
    paint(ctx,b){
      const img=pieceImage(this.id,b,this.keys);
      ctx.drawImage(img,-1.34,-1.34,2.68,2.68);
      if(this.keys){
        ctx.beginPath();ctx.roundRect(-.99,-.83,1.98,1.68,.35);ctx.clip();
      }
    }
  };
})();
