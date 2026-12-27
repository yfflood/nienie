'use strict';
// The filling is a mass of mobile beads with short-lived links. There is no
// reference mesh: moving or folding a strand changes its resting shape.
window.Slime=(()=>{
  const gap=.086, stepY=gap*.866, cell=.115, bins=32;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const color=s=>s.slice(1).match(/../g).map(x=>parseInt(x,16));
  const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const spectrum=['#ff497d','#ff9252','#ffe24c','#7fed85','#43dbf3','#708aff','#c064fa'].map(color);
  const rainbow=Array.from({length:256},(_,i)=>{
    const p=i/255*(spectrum.length-1),lo=Math.floor(p);
    return blend(spectrum[lo],spectrum[Math.ceil(p)],p-lo);
  });
  const N=150, size=N*N, rad=.232;
  const eighth=x=>{x*=x;x*=x;return x*x;};
  const grid=()=>new Float32Array(size);
  class Slime {
    constructor(canvas,inside,item,liquid,lift,zoom,reduced=false) {
      this.canvas=canvas;
      this.ctx=canvas.getContext('2d');
      this.reduced=reduced;
      this.cy=.24-lift;
      this.half=1.34/zoom;
      this.milk=blend(color(item.core),[255,249,240],.34);
      this.jam=liquid?color(liquid[0]):blend(color(item.chip),[245,159,221],.27);
      this.deep=liquid?color(liquid[1]):color(item.chip);
      this.liquid=!!liquid;
      this.rainbow=!!item.rainbow;
      this.pearls=item.pearls;
      this.field=grid(); this.ink=grid(); this.height=grid();this.broad=grid();
      this.normalX=grid();this.normalY=grid();
      this.buckets=new Int32Array(bins*bins);
      this.make(inside);
    }
    make(inside=null) {
      this.beads=[];
      const cy=this.cy;
      for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++){
        let x=(i+(j&1)*.5)*gap, y=j*stepY;
        if(inside?!inside(x/.92,y/.92+cy):x*x+y*y>.79*.79)continue;
        x+=(Math.random()-.5)*.012; y+=(Math.random()-.5)*.012;
        const u=x+.16*Math.sin(5*y+1.8*x),v=y+.23*Math.sin(x*5-y);
        const spiral=Math.cos(Math.hypot(u,v)*12-2*Math.atan2(v,u)+2.5*y);
        // Pigment and the soft mounds beneath the round pieces are carried
        // by the beads themselves, so both stretch and fold with the gel.
        let ink=clamp((spiral+.25)*1.04,0,1),bump=0;
        if(this.rainbow)ink=clamp(.5+.32*x-.62*y+.052*Math.sin(x*5+y*3),0,1);
        if(this.pearls&&inside){
          let d=Infinity;
          for(const pearl of this.pearls){
            d=Math.min(d,((x/.92-pearl.x)**2+(y/.92+cy-pearl.y)**2)/(pearl.r**2));
          }
          bump=Math.exp(-d*1.54);
          if(!this.rainbow)ink=.84-.7*bump;
        }
        this.beads.push({x,y:y+cy,ink,bump,press:0,width:1,seed:Math.random(),spin:Math.random()*6.28});
      }
      this.links=[];
      this.next=new Int32Array(this.beads.length);
      this.contacts(true);
      this.held=false;
      this.returning=false;
      this.settle=.24;
    }
    // Collisions prevent a pinch from flattening everything into one point.
    // New neighbours bond where two pieces of slime are pressed together.
    contacts(link=false) {
      const heads=this.buckets, next=this.next, b=this.beads;
      heads.fill(-1);
      if(link)this.links.length=0;
      for(let i=0;i<b.length;i++){
        const a=b[i], k=(16+Math.floor(a.x/cell))+(16+Math.floor((a.y-this.cy)/cell))*bins;
        for(let row=k-bins;row<=k+bins;row+=bins)for(let col=row-1;col<=row+1;col++){
          for(let n=heads[col];n>=0;n=next[n]){
            const c=b[n],dx=a.x-c.x,dy=a.y-c.y,r2=dx*dx+dy*dy;
            if(r2>cell*cell)continue;
            if(link)this.links.push(i,n);
            const spacing=gap*.5*(a.width+c.width);
            if(r2>spacing*spacing)continue;
            const f=.34*(spacing/Math.sqrt(r2+1e-9)-1);
            a.x+=dx*f;a.y+=dy*f;c.x-=dx*f;c.y-=dy*f;
          }
        }
        next[i]=heads[k];heads[k]=i;
      }
    }
    relax() {
      this.surfaceDirty=true;
      const v=this.beads, links=this.links;
      for(let i=0;i<links.length;i+=2){
        const a=v[links[i]],b=v[links[i+1]],dx=b.x-a.x,dy=b.y-a.y,r=dx*dx+dy*dy;
        if(r<.098*.098||r>.34*.34)continue;
        const f=.29*(1-.098/Math.sqrt(r));
        a.x+=dx*f;a.y+=dy*f;b.x-=dx*f;b.y-=dy*f;
      }
      this.contacts();
      for(const b of v){
        b.x=clamp(b.x,-this.xx,this.xx);
        b.y=clamp(b.y,this.cy-this.yy,this.cy+this.yy);
      }
    }
    resize(xMax,yMax,cssSize,ratio,holes=null) {
      this.xx=Math.max(.64,Math.min(xMax,this.half)-.104);
      this.yy=Math.max(.64,Math.min(yMax,this.half)-.104);
      const w=clamp(Math.round(cssSize*ratio),280,520);
      if(!this.buffer||this.canvas.width!==w||this.canvas.height!==w){
        this.canvas.width=this.canvas.height=w;
        this.buffer=this.ctx.createImageData(w,w);
      }
      this.relax();this.draw(holes);
    }
    hit(x,y) {return this.beads.some(b=>(x-b.x)**2+(y-b.y)**2<.042);}
    grab(p,light=false) {
      const {x,y}=p;
      p.clay={x,y,pressure:light?0:.8};
      // Take a new reference only at the start of a gesture, including when
      // catching a moving strand. A second finger shares the first one's grip.
      if(!this.held){
        this.held=true;
        this.returning=false;
        this.holdTime=0;
        this.contacts(true);
        for(const b of this.beads){
          b.fromX=b.x;b.fromY=b.y;b.fromPress=b.press;b.fromWidth=b.width;
        }
      }
      if(!light){
        for(const b of this.beads){
          const d=(b.x-x)**2+(b.y-y)**2;
          if(d<.12)b.press=Math.min(1,b.press+.48*Math.exp(-d*27));
        }
      }
      this.settle=.28;
    }
    release(){
      if(!this.held)return;
      this.held=false;
      // A quick stretch stores more elastic strain. Holding lets more of it
      // become a permanent fold. Never pull back toward the original toy.
      const recoil=.48-.17*clamp(this.holdTime/1.1,0,1);
      for(const b of this.beads){
        b.returnX=(b.fromX-b.x)*recoil;
        b.returnY=(b.fromY-b.y)*recoil;
        b.returnPress=(b.fromPress-b.press)*.78;
        b.returnWidth=(b.fromWidth-b.width)*recoil;
      }
      this.contacts(true);
      this.returning=true;
      this.elapsed=0;
      this.response=0;
      this.settle=.64;
    }
    rebound(dt){
      const t=this.elapsed+=dt;
      // Closed-form damped spring. Apply only this frame's movement so local
      // collision corrections survive, even at a low touch sampling rate.
      const s=this.reduced?1-(1+25*t)*Math.exp(-25*t):
        1-Math.exp(-10*t)*(Math.cos(17*t)+10/17*Math.sin(17*t));
      const next=t>=.6?1:s, delta=next-this.response;
      this.response=next;
      for(const b of this.beads){
        b.x+=b.returnX*delta;b.y+=b.returnY*delta;
        b.press=clamp(b.press+b.returnPress*delta,0,1);
        b.width=clamp(b.width+b.returnWidth*delta,.68,1);
      }
      if(t>=.6){this.returning=false;this.contacts(true);}
    }
    // Exchange motion through the material before contact resolution. A tug
    // brings its neighbours along instead of combing out thin, loose threads.
    spreadMotion(){
      const links=this.links,v=this.beads;
      for(let i=0;i<links.length;i+=2){
        const a=v[links[i]],b=v[links[i+1]];
        if((b.x-a.x)**2+(b.y-a.y)**2>.32**2)continue;
        const dx=(b.mx-a.mx)*.127,dy=(b.my-a.my)*.127;
        a.mx+=dx;a.my+=dy;b.mx-=dx;b.my-=dy;
      }
      for(const b of v){b.x+=b.mx;b.y+=b.my;}
    }
    move(hands,dt) {
      let steps=1,packing=0,active=false;
      for(const p of hands){
        if(!p.clay)this.grab(p,true);
        const h=p.clay;
        const x=clamp(p.x,-this.xx-.03,this.xx+.03);
        const y=clamp(p.y,this.cy-this.yy-.03,this.cy+this.yy+.03);
        h.dx=x-h.x;h.dy=y-h.y;
        if(h.pressure>0||Math.abs(h.dx)+Math.abs(h.dy)>.0001)active=true;
        steps=Math.max(steps,Math.ceil(Math.hypot(h.dx,h.dy)/.051));
      }
      if(this.held)this.holdTime+=dt;
      if(active)this.settle=.32;
      else if(this.settle<=0)return false;
      else this.settle-=dt;
      if(this.returning)this.rebound(dt);
      const count=Math.min(40,steps);
      if(hands.length===2){
        const a=hands[0].clay,b=hands[1].clay;
        const dx=a.x-b.x,dy=a.y-b.y;
        // Shorten bead spacing when fingers close. The same material then
        // stacks higher. Pulling apart or flattening thins the sheet again.
        packing=(Math.hypot(dx,dy)-Math.hypot(dx+a.dx-b.dx,dy+a.dy-b.dy))/count;
      }
      for(let i=0;i<count;i++){
        if(active)for(const b of this.beads)b.mx=b.my=0;
        for(const p of hands){
          const h=p.clay, dx=h.dx/count, dy=h.dy/count;
          const squeeze=Math.min(h.pressure,dt*8/count);
          const drag=Math.min(1,Math.hypot(dx,dy)*14);
          if(drag+squeeze<.0001)continue;
          const speed=Math.hypot(h.dx,h.dy)/Math.max(.012,dt);
          const grip=1-.23*speed/(speed+2.5);
          for(const b of this.beads){
            const ex=b.x-h.x,ey=b.y-h.y,r2=ex*ex+ey*ey;
            if(r2>1.14)continue;
            const weight=Math.exp(-r2*(hands.length>1?5.8:4.55));
            const brush=Math.min(1,1.13*weight)*grip;
            const push=.28*squeeze*weight*weight;
            b.width=clamp(b.width-packing*weight*.56+(.07*squeeze-.006*drag)*weight,.68,1);
            b.mx+=dx*brush+ex*push;
            b.my+=dy*brush+ey*push;
            b.press=clamp(b.press*(1-drag*weight*.42)+squeeze*weight**4,0,1);
            b.spin+=(dx*ey-dy*ex)*weight*11;
          }
          h.x+=dx;h.y+=dy;h.pressure-=squeeze;
        }
        if(active)this.spreadMotion();
        this.relax();
      }
      return true;
    }
    // Smooth particle density gives us the sheet thickness. A second, wider
    // sample rounds the body. Pigment and tiny inclusions travel with the mass.
    surface(){
      const z=this.field,pig=this.ink,h=this.height,wide=this.broad;
      const nx=this.normalX,ny=this.normalY,s=N/(this.half*2);
      z.fill(0);pig.fill(0);h.fill(0);wide.fill(0);
      const r=rad*s, inv=1/(r*r), scale=4*gap*stepY/(Math.PI*rad*rad);
      for(const b of this.beads){
        const x=N/2+b.x*s,y=N/2-(b.y-this.cy)*s;
        const l=Math.max(0,Math.floor(x-r)),right=Math.min(N-1,x+r);
        for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(N-1,y+r);j++){
          const a=(j-y)*(j-y)*inv;
          for(let i=l,k=j*N+l;i<=right;i++,k++){
            const v=1-a-(i-x)*(i-x)*inv;
            if(v<=0)continue;
            const w=v*v*v*scale;
            z[k]+=w;pig[k]+=b.ink*w;h[k]+=(b.press-b.bump)*w;
          }
        }
      }
      // A broad average gives a continuous convex highlight across folds.
      const radius=16;
      for(let j=0;j<size;j+=N){
        let sum=0;
        for(let i=-radius;i<N;i++){
          if(i+radius<N)sum+=z[j+i+radius];
          if(i>radius)sum-=z[j+i-radius-1];
          if(i>=0)wide[j+i]=sum/(radius*2+1);
        }
      }
      for(let i=0;i<N;i++){
        let sum=0;
        for(let j=-radius;j<N;j++){
          if(j+radius<N)sum+=wide[(j+radius)*N+i];
          if(j>radius)sum-=wide[(j-radius-1)*N+i];
          if(j<0)continue;
          const k=j*N+i,d=z[k],t=sum/(radius*2+1);
          h[k]=Math.sqrt(Math.max(0,d-.095))*.192+.242*t-.146*h[k]/Math.max(1,d);
          if(d>.01)pig[k]/=d;
        }
      }
      const s2=s*.25;
      for(let k=2*N+2;k<size-2*N-2;k++){
        nx[k]=(h[k-2]-h[k+2])*s2;
        ny[k]=(h[k-2*N]-h[k+2*N])*s2;
      }
    }
    shade(){
      this.surface();
      const w=this.canvas.width, data=this.buffer.data;
      const z=this.field,pig=this.ink, nx=this.normalX,ny=this.normalY;
      const milk=this.milk;
      data.fill(0);
      const scale=N/w;
      for(let j=0;j<w;j++){
        const y=j*scale, v=y|0, fy=y-v;
        if(v<2||v>=N-3)continue;
        for(let i=0,idx=j*w*4;i<w;i++,idx+=4){
          const x=i*scale,u=x|0,fx=x-u,k=v*N+u;
          if(u<2||u>=N-3||z[k]<.026)continue;
          const a=(1-fx)*(1-fy),b=fx*(1-fy),c=(1-fx)*fy,d=fx*fy;
          const depth=z[k]*a+z[k+1]*b+z[k+N]*c+z[k+N+1]*d;
          if(depth<.106)continue;
          const sx=nx[k]*a+nx[k+1]*b+nx[k+N]*c+nx[k+N+1]*d;
          const sy=ny[k]*a+ny[k+1]*b+ny[k+N]*c+ny[k+N+1]*d;
          const nz=1/Math.sqrt(1+sx*sx+sy*sy), ax=sx*nz,ay=sy*nz;
          const dye=pig[k]*a+pig[k+1]*b+pig[k+N]*c+pig[k+N+1]*d;
          let syrup=clamp((dye-.16)*1.55,0,1);
          syrup=syrup*syrup*(3-2*syrup);
          const tint=this.rainbow?.93:(.17+.83*syrup)*(this.liquid?1:.79);
          const jam=this.rainbow?rainbow[clamp(Math.round(255*dye),0,255)]:this.jam;
          const deep=this.rainbow?jam:this.deep;
          const front=.65*nz-.39*ax-.645*ay;
          const warmth=clamp((1-front)*.49+.12*y/N,0,.84);
          const body=clamp(depth*1.2,0,1);
          const inside=.11+.16*warmth+.24*(1-body);
          const rim=(1-nz)*(1-nz);
          // Softbox reflection, a sharp secondary glint and a transmitted edge.
          const h1=eighth(Math.max(0,-.373*ax-.479*ay+.7946*nz));
          const h2=eighth(Math.max(0,.592*ax-.179*ay+.7857*nz));
          const h3=eighth(Math.max(0,-.698*ax+.12*ay+.7059*nz));
          const spec=.26*h1*h1+1.24*eighth(h1)+.83*eighth(h2)+.8*eighth(h3*h3);
          const edge=clamp(1-depth*1.62,0,1);
          const light=clamp(spec+rim*.52+.08*(1-body)+Math.max(0,ay-.4)*.52+
            .62*eighth(1-Math.abs(edge-.44))*(.18+.82*Math.max(0,-ay-ax*.64)),0,1);
          const glass=1-light,fade=1-inside;
          const sat=1-tint;
          data[idx]=((milk[0]*sat+jam[0]*tint)*fade+deep[0]*inside)*(1.05-warmth*.16)*glass+255*light;
          data[idx+1]=((milk[1]*sat+jam[1]*tint)*fade+deep[1]*inside)*(1.08-warmth*.44)*glass+254*light;
          data[idx+2]=((milk[2]*sat+jam[2]*tint)*fade+deep[2]*inside)*(1.13-warmth*.38)*glass+255*light;
          data[idx+3]=Math.min(1,(depth-.106)*22)*(238+16*body);
        }
      }
      this.surfaceDirty=false;
    }
    draw(holes=null,grips=[]){
      if(this.surfaceDirty)this.shade();
      const ctx=this.ctx,w=this.canvas.width;
      ctx.putImageData(this.buffer,0,0);
      ctx.save();
      const unit=w/(this.half*2);
      ctx.translate(w/2,w/2);ctx.scale(unit,unit);
      const colors=['#ff727d','#ffce52','#82efda','#c498ff','#fffced'];
      for(const b of this.beads){
        if(b.seed>.098)continue;
        const x=b.x,y=this.cy-b.y;
        ctx.save();ctx.translate(x,y);ctx.rotate(b.spin);
        if(b.seed<.062){
          const r=.011+b.seed*.32;
          ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
          ctx.lineWidth=.003;ctx.strokeStyle='#96405344';ctx.stroke();
          ctx.fillStyle='#fff8e333';ctx.fill();
          ctx.rotate(-b.spin);
          ctx.beginPath();ctx.arc(0,0,r*.72,3.43,4.76);
          ctx.lineWidth=.006;ctx.lineCap='round';ctx.strokeStyle='#ffffffed';ctx.stroke();
        }else{
          ctx.lineCap='round';ctx.lineWidth=.021;
          ctx.strokeStyle=colors[Math.floor(600*b.seed)%colors.length];
          ctx.beginPath();ctx.moveTo(0,-.012);ctx.lineTo(0,.012);ctx.stroke();
          ctx.strokeStyle='#fffff0aa';ctx.lineWidth=.005;ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
      if(holes)this.uncover(holes,grips,unit);
    }
    // Only the exposed area changes as chips come off. The same particles,
    // highlights and pigment remain in the material from the first opening.
    uncover(holes,grips,unit){
      const ctx=this.ctx,mid=this.canvas.width/2;
      const mask=new Path2D();
      mask.addPath(holes,new DOMMatrix().translate(mid-1.25*unit,mid+(this.cy-1.6)*unit)
        .scale(unit*2.5/768));
      for(const [x,y,dx,dy] of grips){
        const len=Math.hypot(dx,dy);
        if(len<.012)continue;
        // A strip of the actual moving filling can be lifted above the rim.
        const r=.154*Math.min(1,len/.15), tip=.77*r, waist=r/(1+len*1.9);
        const strand=new Path2D();
        strand.moveTo(0,-r);
        strand.bezierCurveTo(.26*len,-waist,.68*len,-waist,len,-tip);
        strand.arc(len,0,tip,-Math.PI/2,Math.PI/2);
        strand.bezierCurveTo(.68*len,waist,.26*len,waist,0,r);
        strand.arc(0,0,r,Math.PI/2,1.5*Math.PI);
        const axis=new DOMMatrix().translate(mid+x*unit,mid+(this.cy-y)*unit)
          .rotate(Math.atan2(-dy,dx)*180/Math.PI).scale(unit);
        mask.addPath(strand,axis);
        // Shade the raised strand directly over the moving marbling.
        ctx.save();
        ctx.setTransform(axis);
        ctx.globalCompositeOperation='source-atop';
        ctx.globalAlpha=Math.min(1,len/.35);
        const light=ctx.createLinearGradient(0,-r,0,r);
        light.addColorStop(0,'#70213440');
        light.addColorStop(.24,'#fff9e8a8');
        light.addColorStop(.4,'#fff6e931');
        light.addColorStop(.53,'#fff6e900');
        light.addColorStop(.85,'#83203566');
        light.addColorStop(1,'#fff2c180');
        ctx.fillStyle=light;ctx.fill(strand);
        ctx.fillStyle='#ffffffc9';
        ctx.beginPath();ctx.ellipse(len,-.38*tip,.36*tip,.153*tip,0,0,Math.PI*2);
        ctx.fill();ctx.restore();
      }
      ctx.save();
      ctx.globalCompositeOperation='destination-in';
      ctx.fillStyle='#fff';ctx.fill(mask);
      ctx.restore();
    }
  }
  return Slime;
})();
