'use strict';
// A rupture ejects one pressurised pocket. Each arm has its own inertia;
// its neck pinches shut and its free end lands independently of the others.
window.Syrup=(()=>{
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const sat=x=>clamp(x,0,1);
  const ease=x=>{x=sat(x);return x*x*(3-2*x);};
  const rand=(a,b)=>a+(b-a)*Math.random();
  const rgb=hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16));
  const tau=Math.PI*2;
  const dot=(ctx,x,y,w,h,color,angle=0)=>{
    ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,tau);ctx.fillStyle=color;ctx.fill();
  };

  // Each tapered capsule contributes a squared half-thickness. Smooth unions
  // keep the meniscus continuous between the crown, ligaments and flying beads.
  // Only rasterise the projected footprint; the height gradient supplies the
  // curved surface normals for the two studio lights and transmitted colour.
  class Surface{
    constructor(palette){
      this.colors=palette.map(rgb);
      this.canvas=document.createElement('canvas');
      this.ctx=this.canvas.getContext('2d');
      this.parts=[];
    }
    add(a,b=a){
      if(Math.max(a.r,b.r)<.003)return;
      this.parts.push([a,b]);
    }
    render(ctx,slow){
      if(!this.parts.length)return;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      const res=slow?110:158;
      for(const pair of this.parts)for(const p of pair){
        x0=Math.min(x0,p.x-p.r);x1=Math.max(x1,p.x+p.r);
        y0=Math.min(y0,p.y-p.r);y1=Math.max(y1,p.y+p.r);
      }
      x0=(Math.floor(x0*res)-4)/res;y1=(Math.ceil(y1*res)+4)/res;
      const w=Math.ceil((x1-x0)*res)+5,h=Math.ceil((y1-y0)*res)+5;
      if(!this.field||w>this.canvas.width||h>this.canvas.height){
        const width=this.canvas.width=Math.max(this.canvas.width,Math.ceil(w/96)*96);
        const height=this.canvas.height=Math.max(this.canvas.height,Math.ceil(h/96)*96);
        this.field=new Float32Array(width*height);
        this.pixels=this.ctx.createImageData(width,height);
      }
      const d=this.field,stride=this.canvas.width,px=this.pixels.data;
      d.fill(-1e4,0,stride*h);
      px.fill(0,0,stride*h*4);
      for(const [a,b] of this.parts){
        const ax=(a.x-x0)*res,ay=(y1-a.y)*res,ar=a.r*res;
        const bx=(b.x-x0)*res,by=(y1-b.y)*res,br=b.r*res;
        const dx=bx-ax,dy=by-ay,dr=br-ar;
        const m=dx*dx+dy*dy-dr*dr;
        const l=Math.floor(Math.min(ax-ar,bx-br))-2,r=Math.ceil(Math.max(ax+ar,bx+br))+2;
        const top=Math.floor(Math.min(ay-ar,by-br))-2,bot=Math.ceil(Math.max(ay+ar,by+br))+2;
        const k=Math.max(1,Math.min(60,Math.min(ar,br)**2*.32));
        for(let j=top;j<=bot;j++)for(let i=l,u=j*stride+i;i<=r;i++,u++){
          const t=m>0?sat(((i-ax)*dx+(j-ay)*dy+ar*dr)/m):+(dr>0);
          const f=(ar+t*dr)**2-(i-ax-t*dx)**2-(j-ay-t*dy)**2;
          const q=d[u],overlap=Math.max(0,k-Math.abs(q-f));
          d[u]=Math.max(q,f)+.25*overlap*overlap/k;
        }
      }
      this.parts.length=0;
      const [base,dark,light]=this.colors;
      for(let j=1;j<h-1;j++)for(let i=1,u=j*stride+1;i<w-1;i++,u++){
        const f=d[u];if(f< -48)continue;
        const dx=.25*(d[u-1]-d[u+1]),dy=.25*(d[u+stride]-d[u-stride]);
        const dz=Math.sqrt(Math.max(0,f)),len=Math.sqrt(dx*dx+dy*dy+dz*dz+.01);
        const coverage=sat(.5+f/(2*len));if(!coverage)continue;
        const x=dx/len,y=dy/len,z=dz/len;
        const key=sat(.54-.38*x+.45*y+.24*z);
        const scatter=sat(.65-.82*dz/34)*.36;
        const fresnel=(1-z)**3;
        const lit=sat(.76*key+.32*z);
        const transmit=sat(.26*key**3+scatter*.61+.48*fresnel+.41*Math.max(0,-y)**4);
        const lobe=sat(-.41*x+.54*y+.735*z);
        const panel=1-sat((((x+.4)*.77+(y-.54)*.64)/.29)**4+(((y-.54)*.77-(x+.4)*.64)/.131)**4);
        const side=sat(.85*x+.21*y+.48*z);
        const glint=sat(.44*lobe**10+.97*panel+.85*side**50+.2*fresnel+.7*sat(-.74*x+.41*y+.535*z)**84);
        for(let c=0;c<3;c++){
          const body=dark[c]+(base[c]-dark[c])*lit;
          const glow=body+(light[c]-body)*transmit;
          px[u*4+c]=glow+(255-glow)*glint;
        }
        px[u*4+3]=coverage*(226+27*z);
      }
      this.ctx.putImageData(this.pixels,0,0,0,0,w,h);
      ctx.save();ctx.translate(x0,y1);ctx.scale(1/res,-1/res);
      ctx.shadowColor='#6c302949';ctx.shadowOffsetX=2;ctx.shadowOffsetY=4;ctx.shadowBlur=5;
      ctx.drawImage(this.canvas,0,0,w,h,0,0,w,h);ctx.restore();
    }
  }

  function land(ctx,p,floor,limit,palette){
    const [base,dark,light]=palette,t=p.rest;
    const radius=p.mass*(1.22+.49*ease(t/.16)+.33*Math.sin(t*26)*Math.exp(-11*t));
    const h=p.mass*(.36+.42*Math.exp(-24*t));
    const x=clamp(p.x,-limit+radius,limit-radius),y=floor-.043*p.z;
    if(t>.78)return;
    ctx.save();ctx.translate(x,y);
    ctx.globalAlpha=1-ease((t-.27)/.5);
    dot(ctx,.008,-.014,radius*1.08,h,'#56263c45');
    const g=ctx.createLinearGradient(0,-h,0,h);
    g.addColorStop(0,dark);g.addColorStop(.26,base);g.addColorStop(.68,light);g.addColorStop(1,base);
    dot(ctx,0,0,radius,h,g);
    dot(ctx,-.48*radius,.39*h,.22*radius,.24*h,'#fffff5e8',.12);
    dot(ctx,.67*radius,-.18*h,.077*radius,.18*h,'#fff6d2c0');
    if(t<.28&&p.mass>.075){
      const q=t/.28;
      ctx.globalAlpha=(1-q)*.72;
      ctx.beginPath();ctx.ellipse(0,0,radius*(.18+.77*q),h*(.15+.63*q),0,3.42,6.15);
      ctx.strokeStyle='#fff7d9';ctx.lineWidth=.008;ctx.stroke();
    }
    ctx.restore();
  }

  function launch(s,pressure,slow,limit,top){
    const parts=s.parts=[];
    const push=(slow?.68:1)*(.92+.14*pressure)*s.dose;
    const tilt=rand(-.21,.21)-s.x*.31;
    const side=Math.random()<.5?1:-1;
    function jet(angle,v,r,delay,link){
      const vx=Math.sin(angle)*v*push,vy=Math.cos(angle)*v*push;
      const room=(limit-Math.sign(vx)*s.x-r)/.66;
      const up=sat((top-s.y-r)/.53);
      parts.push({vx:vx*Math.max(.06,sat(room)),vy:vy>0?vy*Math.sqrt(up):vy,
        vz:rand(.33,1.43),mass:r*s.dose,delay,link,bend:rand(-.067,.067),
        sx:s.x,sy:s.y,rest:0});
    }
    // The heavy central bolus follows the hole briefly while smaller
    // portions flare in a forward fan, with a few loose satellite drops.
    jet(side*2.1,.54,.181,0,0);
    jet(tilt+side*rand(.24,.76),rand(3.7,4.15),.098,.016,.39);
    jet(tilt-side*rand(.80,1.21),rand(3.28,4.1),.113,.031,.35);
    jet(tilt+side*rand(1.49,1.94),rand(3.18,3.9),.088,.008,.33);
    jet(tilt-side*rand(2.06,2.53),rand(2.1,2.77),.072,.052,.287);
    for(let i=0;i<(slow?3:8);i++){
      const a=(i%2?1:-1)*rand(.06,2.1)+tilt;
      jet(a,rand(3.82,5.75),rand(.026,.058),rand(.005,.077),0);
    }
  }
  // The string of liquid follows a curved centreline. A local waist forms
  // halfway along it, then both sides retract towards their own end.
  function tether(surface,a,b,t,detach){
    const q=ease((t/detach-.36)/.64);
    const snap=ease((q-.42)/.58),bend=Math.min(1,9*t);
    const line=(l,h,n)=>{
      let last;
      for(let i=0;i<=n;i++){
        const u=l+(h-l)*i/n;
        const bow=u*(1-u)*4*bend;
        const neck=Math.exp(-19*(u-.5)**2);
        const p={
          x:a.x+(b.x-a.x)*u+b.bend*bow,
          y:a.y+(b.y-a.y)*u+(.023+.054*bend)*bow,
          r:b.r*(.88-.36*u-.19*neck)*Math.max(.09,1-2.05*q*neck)
        };
        if(last)surface.add(last,p);
        last=p;
      }
    };
    if(snap===0)line(0,1,6);
    else if(snap<1){line(0,.5-.5*snap,3);line(.5+.5*snap,1,3);}
  }
  function fly(s,surface,ctx,dt,palette,limit,floor,top){
    const core=s.parts[0];
    let active=false;
    for(const p of s.parts){
      const t=s.age-p.delay;
      if(t<0){active=true;continue;}
      if(!p.rest){
        const main=p===core;
        const u=main?Math.max(0,t-(s.released?.17:.25)):t;
        const follow=main?1-ease((t-.15)/.23):1-ease(t/.19);
        const depth=p.z=p.vz*(1-Math.exp(-2.4*t))*.51;
        const scale=1+.28*depth;
        const spread=(1-Math.exp(-4.7*t))/4.7;
        const r=p.r=p.mass*scale*(.23+.77*ease(t/(main?.093:.073)))*(main?1+.12*Math.sin(26*t)*Math.exp(-3*t):1);
        p.x=clamp(p.sx+(s.x-p.sx)*follow+p.vx*spread*scale,-limit+r,limit-r);
        p.y=Math.min(top-r,p.sy+(s.y-p.sy)*follow+p.vy*(1-Math.exp(-2.6*t))/2.6-5.42*u*u-depth*.085);
        if(p.y<=floor+r*.55&&t>.08&&u>.02){
          p.rest=.001;p.y=floor;
        }else{
          p.y=Math.max(floor+r*.55,p.y);
          const detach=p.link*(s.released?.9:1);
          if(t<detach&&!core.rest)tether(surface,core,p,t,detach);
          // A fast drop is elongated along its velocity, then surface tension
          // draws it back into a sphere before it touches the table.
          const vx=p.vx*Math.exp(-4.7*t),vy=p.vy*Math.exp(-2.6*t)-10.84*u;
          const stretch=Math.min(.22,.008*Math.max(0,p.y-floor-r)/r);
          surface.add(p,{x:p.x-r*vx*stretch,y:p.y-r*vy*stretch,r:r*.77});
        }
      }
      if(p.rest){
        land(ctx,p,floor,limit,palette);
        p.rest+=dt;
      }
      if(p.rest<.78)active=true;
    }
    return active;
  }
  return class Syrup{
    constructor(palette){
      this.palette=palette;this.streams=[];this.surface=new Surface(palette);
    }
    get active(){return this.streams.length!==0;}
    bind(s,clay,x,y){
      const near=[...clay.beads].sort((a,b)=>((a.x-x)**2+(a.y-y)**2)-((b.x-x)**2+(b.y-y)**2)).slice(0,4);
      s.pins=near.map(b=>({b,x:b.x,y:b.y}));s.ox=x;s.oy=y;
    }
    rebind(clay){
      for(const s of this.streams)this.bind(s,clay,0,clay.cy);
    }
    spill(x,y,amount,clay){
      const same=this.streams.find(s=>s.age<.065&&Math.hypot(x-s.ox,y-s.oy)<.16);
      if(same)return same;
      const s={age:0,released:false,dose:clamp(amount,.78,1.12)};
      this.bind(s,clay,x,y);this.streams.push(s);
      if(this.streams.length>4)this.streams.shift();
      return s;
    }
    draw(ctx,dt,{transform,cy,zoom,exposed,pressure,floor,limit,slow}){
      if(!this.active)return;
      const [a,b,c,d,tx,ty]=transform,top=cy+1.06/zoom;
      this.streams=this.streams.filter(s=>{
        let dx=0,dy=0;
        for(const pin of s.pins){dx+=pin.b.x-pin.x;dy+=pin.b.y-pin.y;}
        const mobility=ease((exposed-.28)/.65)/s.pins.length;
        const px=s.ox+dx*mobility,py=cy-s.oy-dy*mobility;
        s.x=clamp(a*px+c*py+tx*2.68/zoom,-limit+.045,limit-.045);
        s.y=clamp(cy-b*px-d*py-ty*2.68/zoom,floor+.07,top-.04);
        if(!s.parts)launch(s,pressure,slow,limit,top);
        s.age+=dt;
        return fly(s,this.surface,ctx,dt,this.palette,limit,floor,top);
      });
      this.surface.render(ctx,slow);
    }
  };
})();
