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
  // Three sliding box filters approximate a Gaussian at the scale of the
  // whole filling. Cost per pixel stays fixed as a large lump rolls around.
  function soften(src,tmp,dst,r){
    const gain=1/(2*r+1);
    for(let j=0;j<size;j+=N){
      let sum=0;
      for(let i=-r;i<N;i++){
        if(i+r<N)sum+=src[j+i+r];
        if(i>r)sum-=src[j+i-r-1];
        if(i>=0)tmp[j+i]=sum*gain;
      }
    }
    for(let i=0;i<N;i++){
      let sum=0;
      for(let j=-r;j<N;j++){
        if(j+r<N)sum+=tmp[(j+r)*N+i];
        if(j>r)sum-=tmp[(j-r-1)*N+i];
        if(j>=0)dst[j*N+i]=sum*gain;
      }
    }
  }
  class Slime {
    // Fraction of the initial strain in a damped spring released at rest.
    // The small overshoot gives way to an exact rest pose on the last frame.
    static recoil(time,slow=false){
      if(time>=1)return 0;
      if(slow)return Math.exp(-10*time)*(1+10*time);
      return Math.exp(-7*time)*(Math.cos(9*time)+7/9*Math.sin(9*time));
    }
    constructor(canvas,inside,item,liquid,lift,zoom,reduced=false) {
      this.canvas=canvas;
      this.ctx=canvas.getContext('2d');
      this.reduced=reduced;
      this.cy=.24-lift;
      this.half=1.34/zoom;
      this.milk=blend(color(item.core),[255,249,240],.3);
      this.jam=liquid?color(liquid[0]):blend(color(item.chip),color(item.core),.23);
      this.deep=liquid?color(liquid[1]):color(item.chip);
      this.liquid=!!liquid;
      this.rainbow=!!item.rainbow;
      this.swirl=item.swirl??0;
      this.field=grid(); this.ink=grid(); this.height=grid();this.broad=grid();
      this.normalX=grid();this.normalY=grid();
      this.buckets=new Int32Array(bins*bins);
      this.make(inside);
    }
    make(inside=null) {
      this.cloud=null;
      this.thickness=1;
      this.beads=[];
      const cy=this.cy;
      for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++){
        let x=(i+(j&1)*.5)*gap, y=j*stepY;
        if(inside?!inside(x/.92,y/.92+cy):x*x+y*y>.79*.79)continue;
        x+=(Math.random()-.5)*.012; y+=(Math.random()-.5)*.012;
        const u=x+.11*Math.sin(5*y+1.8*x),v=y+.09*Math.sin(x*5-y);
        const spiral=Math.cos(Math.hypot(u,v)*7-2*Math.atan2(v,u)+2*y+this.swirl);
        // Pigment travels with the particles as they stretch and fold.
        let ink=clamp(.56+.54*spiral,0,1);
        if(this.rainbow)ink=clamp(.5+.32*x-.62*y+.052*Math.sin(x*5+y*3),0,1);
        this.beads.push({x,y:y+cy,ink,press:0,width:1,seed:Math.random(),spin:Math.random()*6.28});
      }
      this.links=[];
      this.next=new Int32Array(this.beads.length);
      this.contacts(true);
      this.held=false;
      this.returning=false;
      this.settle=.24;
    }
    // Each simulated column owns a bundle of material samples in model space.
    // Keep those samples across turns. This also keeps an old fold or streak
    // of syrup on the same side when the player turns it back towards them.
    bindVolume(proj,m,center=.24){
      this.pivot=center;
      this.moulded=false;
      this.cloud=[];
      this.view=m;
      for(const b of this.beads){
        const x=b.x,y=b.y-center;
        const i=Math.floor((x/.92+1.25)*102.4);
        const j=Math.floor((1.6-(b.y-this.cy)/.92-this.cy)*102.4);
        const k=i+j*256;
        let lo,hi;
        if(proj&&Number.isFinite(proj.depth[k])){
          lo=proj.back[k]*.91;hi=proj.depth[k]*.91;
        }else{
          hi=Math.sqrt(Math.max(.009,.79**2-x*x-(b.y-this.cy)**2))*.88;
          lo=-hi;
        }
        b.ax=b.x;b.ay=b.y;b.samples=[];
        const n=clamp(Math.ceil((hi-lo)/.073),1,30);
        b.front=hi-(hi-lo)*.5/n;
        for(let l=0;l<n;l++){
          const z=lo+(hi-lo)*(l+.5)/n;
          const pt={x:m[0]*x+m[1]*y+m[2]*z,y:m[3]*x+m[4]*y+m[5]*z,
            z:m[6]*x+m[7]*y+m[8]*z,ink:b.ink,seed:l===n-1?b.seed:Math.random(),
            spin:b.spin,press:b.press,width:b.width};
          b.samples.push(pt);this.cloud.push(pt);
        }
      }
    }
    turn(m){
      const a=this.view;
      // Commit motion since the last turn in the old view's tangent plane.
      if(this.moulded){
        for(const b of this.beads){
          const dx=b.x-b.ax,dy=b.y-b.ay;
          for(const p of b.samples){
            p.x+=a[0]*dx+a[1]*dy;p.y+=a[3]*dx+a[4]*dy;p.z+=a[6]*dx+a[7]*dy;
            p.press=b.press;p.width=b.width;p.spin=b.spin;
          }
        }
      }
      const columns=new Map();
      for(const p of this.cloud){
        const x=m[0]*p.x+m[3]*p.y+m[6]*p.z;
        const y=m[1]*p.x+m[4]*p.y+m[7]*p.z+this.pivot;
        const z=m[2]*p.x+m[5]*p.y+m[8]*p.z;
        const row=Math.round((y-this.cy)/stepY);
        const i=Math.round(x/gap-(row&1)*.5)+row*64;
        let b=columns.get(i);
        if(!b){
          b={samples:[],x:0,y:0,ink:0,weight:0,front:-Infinity,press:0,width:0};
          columns.set(i,b);
        }
        b.samples.push(p);b.x+=x;b.y+=y;
        const w=Math.exp(z*3);
        b.ink+=w*p.ink;b.press+=w*p.press;b.width+=w*p.width;b.weight+=w;
        if(z>b.front){b.front=z;b.seed=p.seed;b.spin=p.spin;}
      }
      this.beads=Array.from(columns.values());
      for(const b of this.beads){
        b.x=b.ax=clamp(b.x/b.samples.length,-this.xx,this.xx);
        b.y=b.ay=clamp(b.y/b.samples.length,this.cy-this.yy,this.cy+this.yy);
        b.ink/=b.weight;b.press/=b.weight;b.width/=b.weight;
      }
      this.view=m;
      this.moulded=this.returning=this.held=false;
      this.next=new Int32Array(this.beads.length);
      this.contacts(true);this.settle=0;this.surfaceDirty=true;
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
    resize(xMax,yMax,cssSize,ratio,holes=null,minPixels=280) {
      this.xx=Math.max(.64,Math.min(xMax,this.half)-.104);
      this.yy=Math.max(.64,Math.min(yMax,this.half)-.104);
      const w=clamp(Math.round(cssSize*ratio),minPixels,520);
      if(!this.buffer||this.canvas.width!==w||this.canvas.height!==w){
        this.canvas.width=this.canvas.height=w;
        this.buffer=this.ctx.createImageData(w,w);
      }
      this.relax();this.draw(holes);
    }
    hit(x,y) {return this.beads.some(b=>(x-b.x)**2+(y-b.y)**2<.042);}
    grab(p,light=false) {
      this.moulded=true;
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
      const depth=this.beads[0]?.space ? (this.depth??=grid()) : null;
      if(depth)depth.fill(0);
      const relief=this.cloud?(this.relief??=grid()):null;
      if(relief)relief.fill(0);
      const r=rad*s, inv=1/(r*r), scale=4*gap*stepY/(Math.PI*rad*rad);
      for(const b of this.beads){
        const p=b.space??b;
        const x=N/2+p.x*s,y=N/2-(p.y-this.cy)*s;
        const l=Math.max(0,Math.floor(x-r)),right=Math.min(N-1,x+r);
        for(let j=Math.max(0,Math.floor(y-r));j<=Math.min(N-1,y+r);j++){
          const a=(j-y)*(j-y)*inv;
          for(let i=l,k=j*N+l;i<=right;i++,k++){
            const v=1-a-(i-x)*(i-x)*inv;
            if(v<=0)continue;
            const w=v*v*v*scale;
            z[k]+=w;pig[k]+=b.ink*w;h[k]+=b.press*w;
            if(depth)depth[k]+=p.z*w;
            if(relief)relief[k]+=b.front*w;
          }
        }
      }
      // The broad volume bends the reflection across the entire mound. The
      // narrow meniscus and dents retain the actual particle contour.
      const r0=Math.round(s*.40);
      soften(z,nx,wide,r0);
      soften(wide,nx,wide,r0+2);
      soften(wide,nx,wide,r0-2);
      // Reconstruct the facing envelope of the rotated volume for the
      // highlights. Smooth it over several columns so individual samples
      // never appear as facets when a fold turns towards the camera.
      if(relief){
        const r=Math.round(s*.13);
        soften(relief,nx,relief,r);
        soften(z,nx,ny,r);
      }
      for(let k=0;k<size;k++){
        const d=z[k];
        h[k]=Math.sqrt(Math.max(0,d-.095))*.129+.81*wide[k]+.106*Math.sqrt(Math.max(0,wide[k]))-.149*h[k]/Math.max(1,d);
        if(relief){
          const surface=relief[k]/Math.max(.18,ny[k]);
          h[k]+=.44*(surface-.58*wide[k])*clamp(ny[k],0,1);
        }
        if(depth)h[k]=h[k]*this.thickness+depth[k]/Math.max(.12,d);
        if(d>.01)pig[k]/=d;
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
          const syrup=dye*dye*(3-2*dye);
          const tint=this.rainbow ? .95 : this.liquid ? .34+.62*syrup : .15+.47*syrup;
          const jam=this.rainbow?rainbow[clamp(Math.round(255*dye),0,255)]:this.jam;
          const deep=this.rainbow?jam:this.deep;
          const front=.43*nz-.53*ax-.73*ay;
          const shade=clamp((1-front)*.63,0,1);
          const body=clamp(depth*1.14,0,1);
          const inside=.10+.22*shade+.14*(1-body);
          const rim=(1-nz)*(1-nz);
          // Rectangular studio panel, diffuse halo and a cooler strip light.
          const h1=eighth(Math.max(0,-.373*ax-.479*ay+.7946*nz));
          const h2=eighth(Math.max(0,.675*ax-.17*ay+.718*nz));
          const u1=4.6*(.78*ax-.61*ay),v1=16*(.488*ax+.628*ay+.606*nz);
          const ux=u1*u1,vy=v1*v1;
          const area=ux*ux+vy*vy;
          const panel=h1/(1+area*(.3+.68*area));
          const side=h2*h2/(1+443*(ax-.675)*(ax-.675));
          const dot=eighth(Math.max(0,-.625*ax-.298*ay+.721*nz));
          const bead=eighth(dot*dot);
          const glint=bead*bead;
          const glow=Math.max(0,ay-.29);
          const transmit=glow*glow*(.46+.64*body);
          const spec=.29*h1*h1+.72*panel+.84*side+.93*glint*glint;
          const light=clamp(spec+.56*rim+.038*(1-body)+
            .39*eighth(Math.max(0,1-Math.abs(depth-.34)))*(.18+.82*Math.max(0,-ay-ax*.64)),0,1);
          const glass=1-light,fade=1-inside;
          const sat=1-tint;
          const cool=Math.max(0,ax)*rim*1.6;
          data[idx]=(((milk[0]*sat+jam[0]*tint)*fade+deep[0]*inside)*(1.135-shade*.43)+transmit*278+cool*48)*glass+255*light;
          data[idx+1]=(((milk[1]*sat+jam[1]*tint)*fade+deep[1]*inside)*(1.13-shade*.61)+transmit*204+cool*156)*glass+255*light;
          data[idx+2]=(((milk[2]*sat+jam[2]*tint)*fade+deep[2]*inside)*(1.12-shade*.48)+transmit*157+cool*244)*glass+255*light;
          data[idx+3]=Math.min(1,(depth-.106)*22)*(238+16*body);
        }
      }
      this.surfaceDirty=false;
    }
    draw(holes=null,grips=[],lip=null){
      if(this.surfaceDirty)this.shade();
      const ctx=this.ctx,w=this.canvas.width;
      ctx.putImageData(this.buffer,0,0);
      ctx.save();
      const unit=w/(this.half*2);
      ctx.translate(w/2,w/2);ctx.scale(unit,unit);
      const colors=['#ff727d','#ffce52','#82efda','#c498ff','#fffced'];
      const bubble=ctx.createRadialGradient(.25,.33,.02,0,0,1);
      bubble.addColorStop(0,'#fff8deb5');bubble.addColorStop(.58,'#fffbef12');
      bubble.addColorStop(1,'#73365562');
      for(const b of this.beads){
        if(b.seed>.075)continue;
        const p=b.space??b,x=p.x,y=this.cy-p.y;
        ctx.save();ctx.translate(x,y);
        if(b.seed<.056){
          const r=.01+b.seed*.45;
          ctx.scale(r,r);
          ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fillStyle=bubble;ctx.fill();
          ctx.beginPath();ctx.arc(0,0,.73,3.42,4.63);
          ctx.lineWidth=.23;ctx.lineCap='round';ctx.strokeStyle='#ffffffed';ctx.stroke();
          ctx.beginPath();ctx.arc(0,0,.92,.46,1.7);
          ctx.lineWidth=.16;ctx.strokeStyle='#fff9e9a1';ctx.stroke();
        }else{
          ctx.save();ctx.translate(.004,.007);ctx.rotate(b.spin);
          ctx.lineCap='round';ctx.lineWidth=.024;ctx.strokeStyle='#531f502f';
          ctx.beginPath();ctx.moveTo(0,-.012);ctx.lineTo(0,.012);ctx.stroke();ctx.restore();
          ctx.rotate(b.spin);
          ctx.lineCap='round';ctx.lineWidth=.021;
          ctx.beginPath();ctx.moveTo(0,-.012);ctx.lineTo(0,.012);
          ctx.strokeStyle=colors[Math.floor(600*b.seed)%colors.length];ctx.stroke();
          ctx.strokeStyle='#fffff0aa';ctx.lineWidth=.005;ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
      window.Toppings?.draw(ctx,this);
      if(holes)this.uncover(holes,grips,unit,lip);
    }
    // Only the exposed area changes as chips come off. The same particles,
    // highlights and pigment remain in the material from the first opening.
    uncover(holes,grips,unit,lip){
      const ctx=this.ctx,mid=this.canvas.width/2;
      const mask=new Path2D();
      const projection=new DOMMatrix().translate(mid-1.25*unit,mid+(this.cy-1.6)*unit)
        .scale(unit*2.5/768);
      mask.addPath(holes,projection);
      if(lip){
        ctx.save();ctx.clip(mask);ctx.setTransform(projection);
        ctx.globalCompositeOperation='source-atop';
        ctx.lineJoin='round';ctx.lineCap='round';
        ctx.translate(2.3,3.5);
        for(const [width,color] of [[19,'#571e301d'],[12,'#55142927'],[7,'#50172a36']]){
          ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(lip);
        }
        ctx.translate(-3.2,-4.8);
        ctx.lineWidth=4;ctx.strokeStyle='#ffebc78c';ctx.stroke(lip);ctx.restore();
      }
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
