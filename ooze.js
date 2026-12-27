'use strict';
// One squeeze releases a finite portion. Once it pinches off, its tail falls
// into the same puddle as the leading edge and the last ripple subsides.
window.Syrup=(()=>{
  const tau=2*Math.PI, steps=28;
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
  function oval(ctx,x,y,rx,ry,fill,angle=0){
    ctx.fillStyle=fill;ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,angle,0,tau);ctx.fill();
  }

  function pool(ctx,x,y,t,dose,palette,limit,phase){
    const [color,dark,light]=palette;
    const w=(.1+.13*ease(t/2)+.055*ease(t/5))*(.97+.09*dose)*ease(t/.21);
    if(w<.002)return;
    const h=.29*w, cx=clamp(x,-limit+w,limit-w);
    ctx.save();ctx.translate(cx,y);
    oval(ctx,0,.018,w*1.14,h*1.07,'#4d3a5a26');
    const puddle=new Path2D();
    for(let i=0;i<=48;i++){
      const a=tau*i/48, f=1+.073*Math.sin(a*3+phase)+.043*Math.sin(5*a-t*1.8);
      const px=Math.cos(a)*w*f,py=Math.sin(a)*h*f;
      if(i===0)puddle.moveTo(px,py);else puddle.lineTo(px,py);
    }
    puddle.closePath();
    const shine=ctx.createLinearGradient(0,-h,0,h);
    shine.addColorStop(0,dark);shine.addColorStop(.26,color);shine.addColorStop(.66,light);
    shine.addColorStop(.84,color);shine.addColorStop(1,dark);
    ctx.fillStyle=shine;ctx.fill(puddle);
    ctx.strokeStyle=dark+'a0';ctx.lineWidth=.006;ctx.stroke(puddle);
    ctx.clip(puddle);
    oval(ctx,-w*.64,-h*.35,w*.18,h*.18,'#ffffffd9',-.22);
    oval(ctx,w*.71,h*.28,w*.097,h*.15,'#ffffffba',-.28);
    // Ripples originate at the foot of the stream and fade into the pool.
    for(let k=0;k<2;k++){
      const v=(t*1.22+k*.5)%1;
      ctx.globalAlpha*=(1-v)*.72;
      ctx.lineWidth=.007;ctx.strokeStyle='#fffdf1';
      ctx.beginPath();ctx.ellipse(x-cx,-.007,w*(.15+.81*v),h*(.105+.61*v),0,.33,2.69);ctx.stroke();
    }
    ctx.restore();
  }

  // Sample the same smooth curve for every band of reflected light. A band
  // follows the liquid even if the outlet moves sideways while being pulled.
  function band(ctx,x,r,dy,left,right,color,cap=0,tailCap=cap){
    ctx.beginPath();ctx.moveTo(x[0]+r[0]*left,0);
    for(let i=1;i<steps;i++){
      const a=x[i]+r[i]*left,b=x[i+1]+r[i+1]*left;
      ctx.quadraticCurveTo(a,i*dy,(a+b)*.5,(i+.5)*dy);
    }
    const tail=steps*dy, end=x[steps], b=r[steps];
    ctx.lineTo(end+b*left,tail);
    ctx.bezierCurveTo(end+b*left,tail+tailCap*b*1.32,end+b*right,tail+tailCap*b*1.32,end+b*right,tail);
    for(let i=steps-1;i>0;i--){
      const a=x[i]+r[i]*right,b=x[i-1]+r[i-1]*right;
      ctx.quadraticCurveTo(a,i*dy,(a+b)*.5,(i-.5)*dy);
    }
    ctx.lineTo(x[0]+r[0]*right,0);
    const head=r[0]*cap*1.22;
    ctx.bezierCurveTo(x[0]+r[0]*right,-head,x[0]+r[0]*left,-head,x[0]+r[0]*left,0);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  // The rounded meniscus and the free end share the shaft's silhouette,
  // but bend reflections around their own centres of curvature.
  function lens(ctx,x,y,r,side,color,dark,light){
    if(r<.003)return;
    const g=ctx.createRadialGradient(x-.38*r,y-.46*r,.02*r,x,y,1.67*r);
    g.addColorStop(0,'#fffef1');g.addColorStop(.15,light);
    g.addColorStop(.43,color);g.addColorStop(.63,dark+'b8');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(x-2*r,y-2*r,4*r,4*r);
    oval(ctx,x+.73*r,y+.04*r*side,.061*r,.31*r,'#fff9de9e',.19*side);
    oval(ctx,x-.33*r,y-.49*r,.23*r,.09*r,'#fffff4',-.59);
  }

  function pour(ctx,s,room,dt,palette,limit) {
    const [color,dark,light]=palette;
    const {age,phase,force}=s;
    const start=ease(age/.14);
    const full=Math.max(.018,room);
    const reach=.025+.56*age+1.32*age*age;
    const end=s.wet?full:Math.min(full,reach);
    if(reach>=full||s.wet)s.wet+=dt;
    const fall=Math.max(0,s.tail-.31);
    const gap=fall*(.68+3.85*fall);
    const h=Math.max(0,end-gap);
    if(h<.002||s.done){
      s.done+=dt;
      ctx.save();
      ctx.globalAlpha=1-ease((s.done-.15)/.49);
      pool(ctx,s.impact??s.x,full,s.wet,force,palette,limit,phase);
      ctx.restore();
      return;
    }
    const wet=ease(s.wet/.25);
    const dy=h/steps, base=(.045+.023*force)*s.dose*start;
    const x=s.xs,r=s.rs;
    const travel=s.clock;
    const swing=clamp(s.lag-s.x,-.48*end,.48*end);
    for(let i=0;i<=steps;i++){
      const y=gap+i*dy,v=y/end;
      const delay=y/(.84+.36*y);
      const turn=phase+tau*(travel-delay)*1.16;
      const swell=.95+.10*Math.sin(turn)+.23*Math.pow(.5+.5*Math.sin(turn-1.5),5);
      const pulse=1+.055*Math.sin(phase+travel*4.7-y*4);
      const neck=.93/Math.sqrt(1+1.95*y);
      const head=Math.exp(-y*y/.008);
      const tip=Math.exp(-(end-y)*(end-y)/.007);
      const foot=wet*Math.exp(-(end-y)/.027);
      const thickness=1-.97*ease((s.tail-(y-gap)*.43)/.32);
      r[i]=base*(neck*swell+head*.72*pulse+tip*(.88-.73*wet)+.91*foot)*thickness;
      x[i]=s.x+swing*v*(1.6-.6*v)+Math.min(1,3*y)*(.018*Math.sin(v*3.3+phase+travel*1.5)+
        .009*Math.sin(turn*.5)+.038*v*Math.sin(phase));
    }
    if(s.wet){
      s.impact=x[steps];
      pool(ctx,s.impact,full,s.wet,force,palette,limit,phase);
    }
    ctx.translate(0,gap);
    ctx.save();
    const shade=ctx.createLinearGradient(0,-.1,0,.84);
    shade.addColorStop(0,'#68301abc');shade.addColorStop(.62,'#58233d38');shade.addColorStop(1,'#61234000');
    ctx.translate(.023,.036);ctx.globalAlpha=.34;
    band(ctx,x,r,dy,-1.31,1.31,shade,1.25);
    ctx.translate(-.011,-.018);ctx.globalAlpha=.42;
    band(ctx,x,r,dy,-1.08,1.08,shade,1);
    ctx.restore();
    // A shaded lip and edge reflections give even the thin trailing part
    // enough contrast against a filling of the same flavour.
    ctx.save();
    ctx.globalAlpha=.96;
    band(ctx,x,r,dy,-1,1,color,1,1-wet*.75);
    ctx.clip();
    for(let i=0;i<6;i++){
      const w=i*.094;
      band(ctx,x,r,dy,-.96+w,.51-w,light+'31',.7);
      band(ctx,x,r,dy,.01+w,.99-w*.4,dark+'2c',.7);
    }
    const stripe=ctx.createLinearGradient(0,0,0,h);
    stripe.addColorStop(0,'#fffce290');stripe.addColorStop(.42,'#fffaee45');
    stripe.addColorStop(1,'#fffcf6df');
    band(ctx,x,r,dy,-.7,-.34,'#fff7dc4d',.38);
    band(ctx,x,r,dy,-.624,-.49,stripe,.27);
    band(ctx,x,r,dy,.79,.97,light+'a9',.36);
    band(ctx,x,r,dy,.83,.89,'#fffaf2b5',.16);
    const head=r[0];
    lens(ctx,x[0],0,head,-1,color,dark,light);
    ctx.globalAlpha=1-wet;
    lens(ctx,x[steps],h,r[steps],1,color,dark,light);
    ctx.restore();
    if(wet>0){
      const foot=r[steps];
      ctx.save();ctx.globalAlpha=wet*.90;
      oval(ctx,x[steps],h+.095*foot,foot*1.1,foot*.29,light);
      oval(ctx,x[steps]+foot*.53,h+.052*foot,foot*.28,foot*.086,'#fff9e8');
      ctx.restore();
    }
    // The highlights advect downwards without cutting the column into drops.
    for(let k=0;k<4;k++){
      const t=(travel+phase/tau+k*.53)%2.12;
      const y=.86*t+.28*t*t-gap;
      if(y<0||y>=h)continue;
      const u=y/dy,i=Math.floor(u),frac=u-i;
      const a=x[i]+(x[i+1]-x[i])*frac,w=r[i]+(r[i+1]-r[i])*frac;
      const slope=Math.atan2(x[i+1]-x[i],dy);
      ctx.save();
      ctx.globalAlpha=ease(y/.09)*ease((h-y)/.085);
      oval(ctx,a-.41*w,y,.153*w,Math.min(.061,1.27*w),'#ffffffee',-slope);
      oval(ctx,a+.36*w,y+.017,.107*w,.26*w,'#fff8cda8',-slope);
      ctx.restore();
    }
    if(wet<1){
      const rad=r[steps];
      ctx.save();ctx.globalAlpha=1-wet;
      oval(ctx,x[steps]-.38*rad,h+.14*rad,.17*rad,.39*rad,'#ffffffd9',.22);
      ctx.restore();
    }
  }

  return class Syrup {
    constructor(palette){
      this.palette=palette;
      this.streams=[];
    }
    get active(){return this.streams.length>0;}
    // A small neighbourhood on the very same gel carries the source once
    // the wax disappears. This keeps it attached while folding the filling.
    bind(s,clay,x,y){
      const near=[...clay.beads].sort((a,b)=>((a.x-x)**2+(a.y-y)**2)-((b.x-x)**2+(b.y-y)**2)).slice(0,4);
      s.pins=near.map(b=>({b,x:b.x,y:b.y}));
      s.ox=x;s.oy=y;
    }
    rebind(clay){
      for(const [i,s] of this.streams.entries()){
        const x=(i-(this.streams.length-1)*.5)*.45,y=clay.cy-.12;
        this.bind(s,clay,x,y);
        s.x=s.lag=x;
      }
    }
    spill(x,y,amount,clay){
      const live=this.streams.find(s=>s.tail<.18&&Math.hypot(x-s.ox,y-s.oy)<.31);
      if(live){
        live.tail=0;live.released=false;live.age=Math.min(live.age,.44);
        return live;
      }
      const s={x,lag:x,age:0,clock:0,phase:Math.random()*tau,force:.42,wet:0,
        released:false,tail:0,done:0,dose:clamp(amount,.78,1.12),
        xs:new Float32Array(steps+1),rs:new Float32Array(steps+1)};
      this.bind(s,clay,x,y);
      this.streams.push(s);
      if(this.streams.length>4)this.streams.shift();
      return s;
    }
    draw(ctx,dt,{transform,cy,zoom,exposed,pressure,floor,limit,slow}){
      if(!this.active)return;
      const [a,b,c,d,tx,ty]=transform;
      for(const s of this.streams){
        let dx=0,dy=0;
        for(const pin of s.pins){dx+=pin.b.x-pin.x;dy+=pin.b.y-pin.y;}
        const mobility=ease((exposed-.28)/.65)/s.pins.length;
        const px=s.ox+dx*mobility, py=cy-s.oy-dy*mobility;
        if(s.tail<.31){
          s.x=clamp(a*px+c*py+tx*2.68/zoom,-limit+.045,limit-.045);
          s.y=Math.max(floor+.06,cy-b*px-d*py-ty*2.68/zoom);
        }
        const y=s.y;
        s.lag+=(s.x-s.lag)*(1-Math.exp(-dt*6.8));
        const force=s.released||s.tail>0?0:pressure;
        s.force+=(force-s.force)*(1-Math.exp(-dt*(force>s.force?8:4.2)));
        s.clock+=dt*(slow?.37:.74)*(1+.53*s.force);
        s.age+=dt*(.86+.29*s.force);
        if(s.age>1.12||(s.released&&s.age>.29))s.tail+=dt;
        ctx.save();ctx.translate(0,y);ctx.scale(1,-1);
        pour(ctx,s,y-floor,dt,this.palette,limit);
        ctx.restore();
      }
      this.streams=this.streams.filter(s=>s.done<.65);
    }
  };
})();
