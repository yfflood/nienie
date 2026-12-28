'use strict';
// A finite pulse leaves the fracture. Viscous strands stretch between the
// moving surface and ejected drops; detached liquid keeps its own momentum.
window.Syrup=(()=>{
  const {min,max,exp,sqrt,abs,hypot}=Math;
  const clamp=(x,a,b)=>max(a,min(b,x));
  const sat=x=>clamp(x,0,1);
  const ease=x=>{x=sat(x);return x*x*(3-2*x);};
  const rand=(a,b)=>a+(b-a)*Math.random();
  const rgb=hex=>hex.slice(1).match(/../g).map(c=>parseInt(c,16));
  const pow4=x=>{x*=x;return x*x;};
  const pow8=x=>{x=pow4(x);return x*x;};
  const tau=2*Math.PI;
  const scale=256/2.5;
  function depthAt(proj,x,y){
    const i=Math.floor((1.25+x)*scale),j=Math.floor((1.6-y)*scale);
    return i>=0&&i<256&&j>=0&&j<256?proj.depth[i+j*256]:-Infinity;
  }
  function slope(proj,x,y){
    const z=proj?depthAt(proj,x,y):-Infinity;
    if(!isFinite(z))return {x:0,y:0,z:1};
    // Central differences at the size of a pinhole, excluding silhouettes.
    const diff=(dx,dy)=>{
      const a=depthAt(proj,x-dx,y-dy),b=depthAt(proj,x+dx,y+dy);
      const l=abs(a-z)<.18,r=abs(b-z)<.18;
      return ((l?a:z)-(r?b:z))/(l&&r?.072:.036);
    };
    const nx=diff(.036,0),ny=diff(0,.036),inv=1/hypot(nx,ny,1);
    return {x:nx*inv,y:ny*inv,z:inv};
  }

  // A smooth union of tapered capsules produces a continuous meniscus.
  // The separate height buffer retains the actual front of overlapping
  // strands, so a falling ligament can pass in front of a wet trail.
  class Surface{
    constructor(palette,ground=false){
      this.colors=palette.map(rgb);
      this.canvas=document.createElement('canvas');
      this.ctx=this.canvas.getContext('2d');
      this.ground=ground;
      this.parts=[];
    }
    add(a,b=a){
      if(max(a.r,b.r)<.003)return;
      this.parts.push([a,b]);
    }
    render(ctx,slow){
      if(!this.parts.length)return;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      const res=slow?124:this.ground?164:clamp(ctx.getTransform().a*1.07,194,254);
      for(const pair of this.parts)for(const p of pair){
        x0=min(x0,p.x-p.r);x1=max(x1,p.x+p.r);
        y0=min(y0,p.y-p.r);y1=max(y1,p.y+p.r);
      }
      x0=(Math.floor(x0*res)-4)/res;y1=(Math.ceil(y1*res)+4)/res;
      const w=Math.ceil((x1-x0)*res)+5,h=Math.ceil((y1-y0)*res)+5;
      if(!this.field||w>this.canvas.width||h>this.canvas.height){
        const width=this.canvas.width=max(this.canvas.width,Math.ceil(w/96)*96);
        const height=this.canvas.height=max(this.canvas.height,Math.ceil(h/96)*96);
        this.field=new Float32Array(width*height);
        this.heights=new Float32Array(width*height);
        this.tmp=new Float32Array(width*height);
        this.pixels=this.ctx.createImageData(width,height);
      }
      const d=this.field,heights=this.heights,stride=this.canvas.width,px=this.pixels.data;
      d.fill(-1e4,0,stride*h);heights.fill(-1e4,0,stride*h);
      px.fill(0,0,stride*h*4);
      for(const [a,b] of this.parts){
        const ax=(a.x-x0)*res,ay=(y1-a.y)*res,ar=a.r*res;
        const bx=(b.x-x0)*res,by=(y1-b.y)*res,br=b.r*res;
        const dx=bx-ax,dy=by-ay,dr=br-ar,az=a.z*res*.17,dz=(b.z-a.z)*res*.17;
        const m=dx*dx+dy*dy-dr*dr;
        const l=Math.floor(min(ax-ar,bx-br))-2,r=Math.ceil(max(ax+ar,bx+br))+2;
        const top=Math.floor(min(ay-ar,by-br))-2,bot=Math.ceil(max(ay+ar,by+br))+2;
        const k=max(1,min(6,min(ar,br)*.42)),blend=1/k;
        for(let j=top;j<=bot;j++)for(let i=l,u=j*stride+i;i<=r;i++,u++){
          const t=m>0?sat(((i-ax)*dx+(j-ay)*dy+ar*dr)/m):+(dr>0);
          const rx=i-ax-t*dx,ry=j-ay-t*dy,rad=ar+t*dr;
          const f=rad*rad-rx*rx-ry*ry;
          if(f< -5*rad-4)continue;
          const distance=f/(2*rad+.01),overlap=max(0,k-abs(d[u]-distance));
          d[u]=max(d[u],distance)+.25*overlap*overlap*blend;
          const height=az+t*dz+sqrt(max(0,f));
          const shared=max(0,.69*k-abs(heights[u]-height));
          heights[u]=max(heights[u],height)+.36*shared*shared*blend;
        }
      }
      this.parts.length=0;
      // Smooth the height along connected jets, without widening the
      // coverage mask or joining independent drops on opposite sides.
      if(!this.ground)for(const a of [1,stride]){
        const input=a===1?heights:this.tmp,output=a===1?this.tmp:heights;
        for(let j=1;j<h-1;j++)for(let i=1,k=j*stride+1;i<w-1;i++,k++){
          if(d[k]<-1.8)continue;
          let sum=input[k]*6,weight=6;
          for(const offset of [-2,-1,1,2]){
            const v=k+a*offset;
            if(d[v]>=-1.8){
              const mass=abs(offset)===1?4:1;
              sum+=mass*input[v];weight+=mass;
            }
          }
          output[k]=sum/weight;
        }
      }
      const [base,dark,light]=this.colors;
      for(let j=1;j<h-1;j++)for(let i=1,u=j*stride+1;i<w-1;i++,u++){
        const f=d[u];if(f<=-.54)continue;
        const dx=heights[u-1]-heights[u+1],dy=heights[u+stride]-heights[u-stride];
        const inv=1/sqrt(dx*dx+dy*dy+4),x=dx*inv,y=dy*inv,z=2*inv;
        const edge=1-z,rim=edge*edge;
        const key=sat(.43-.45*x+.46*y+.24*z);
        // Backlighting and two long softboxes give the wet film a bright
        // line on the lower rim and a highlight along the length of a jet.
        const scatter=.18*sat(1-f*.09);
        const lit=sat(.63*key+.39*z);
        const transmit=sat(.28*pow4(key)+scatter+.36*rim+.53*pow4(max(0,-y)));
        const lobe=pow8(sat(-.41*x+.51*y+.756*z));
        const side=pow8(sat(.782*x+.15*y+.604*z));
        const panel=pow4((.8*x+.6*y+.03)/.3)+pow4((.8*y-.6*x-.64)/.09);
        const bead=pow8(sat(-.67*x+.27*y+.69*z));
        const glint=sat(.39*lobe*lobe+.94/(1+panel*panel)+.82*pow4(side)+.2*rim+pow8(bead));
        const tint=1-glint;
        for(let c=0;c<3;c++){
          const body=dark[c]+(base[c]-dark[c])*lit;
          const glow=body+(light[c]-body)*transmit;
          px[u*4+c]=glow*tint+255*glint;
        }
        px[u*4+3]=sat(.54+f)*(213+29*z+13*glint);
      }
      this.ctx.putImageData(this.pixels,0,0,0,0,w,h);
      ctx.save();ctx.translate(x0,y1);ctx.scale(1/res,-1/res);
      ctx.shadowColor=this.ground?'#6a302772':'#54213b56';
      ctx.shadowOffsetX=1;ctx.shadowOffsetY=this.ground?1.7:3;ctx.shadowBlur=this.ground?2:4;
      ctx.drawImage(this.canvas,0,0,w,h,0,0,w,h);ctx.restore();
    }
  }

  function launch(s,{projector,pressure,slow,limit,name},top){
    const n=slope(projector,s.ox,s.oy);
    const rich=s.rich=['蜂蜜','奶黄','蜜薯','咸蛋黄','焦糖','蛋黄'].includes(name);
    const power=(slow?.66:1)*(.79+.25*pressure)*s.dose;
    const side=abs(n.x)>.18?Math.sign(n.x):Math.random()<.5?1:-1;
    s.normal=n;s.side=side;s.parts=[];s.origin={x:s.x,y:s.y};
    // Only a few thick sheets rupture. Each has a finite initial impulse and
    // a thinner stream of later, slower material trailing behind its rim.
    function jet(vx,vy,mass,delay,life,drip=false){
      const r=mass*s.dose;
      vx=(vx+(drip?.28:.85)*n.x)*power;
      vy=(vy+(drip?.31:1.16)*n.y)*power;
      const free=max(.01,limit-Math.sign(vx)*s.x-r-.075);
      const up=max(.01,top-s.y-r-.03);
      const drag=drip?2.65:rich?2.19:1.83;
      vx=clamp(vx,-free*drag*1.21,free*drag*1.21);
      vy=min(vy,sqrt(23*up)+.75*up);
      s.parts.push({vx,vy,drag,vz:rand(.28,.93)+.52*n.z,delay,
        mass:r,drip,rest:0,neck:rand(.35,.58),twist:rand(-.078,.078),
        life:life*(rich?1.13:.83)*(slow?.88:1),angle:rand(0,tau)});
    }
    // The larger lower tongue clings to the lip before drawing out under
    // its own weight. Finer sprays have already separated by this point.
    jet(side*rand(.27,.68),rand(-1.08,-.65),rich?.117:.094,.029,.525,true);
    jet(side*rand(1.5,2.18),rand(3.28,4.09),.071,.002,.331);
    jet(-side*rand(2.26,3.08),rand(1.4,2.36),.062,.017,.295);
    jet(side*rand(2.1,2.65),rand(-.76,.22),.045,.023,.234);
    if(!slow){
      jet(-side*rand(.38,1.23),rand(2.98,3.48),.035,.045,.205);
      jet(-side*rand(1.25,1.84),rand(-2.1,-1.34),.039,.038,.194);
    }
    for(let i=0;i<(slow?2:rich?5:8);i++){
      const a=rand(.1,2.02),v=rand(3.42,5.24);
      jet(Math.sin(a)*v*(i%2?side:-side),Math.cos(a)*v,rand(.012,.028),rand(.013,.068),0);
    }
  }

  // Puddles remain in board coordinates. Merge spread footprints in plan
  // view before foreshortening them into the shallow ellipse of the board.
  function deposit(pool,surface,p,dt,limit,floor){
    const t=p.rest+=dt,death=.93+.25*sat(p.mass*9);
    if(t>death)return false;
    const fade=1-ease((t-death*.52)/(death*.48));
    const rush=1-exp(-t*23);
    const speed=abs(p.impact);
    const r=p.mass*(.9+(1.01+speed*.066)*rush+.18*Math.sin(t*28)*exp(-9*t))*fade;
    const x=p.lx+p.slide*rush,z=p.lz+.038*rush;
    const point=(x,z,r)=>{
      const edge=max(.18,.963-r/limit);
      const k=min(1,edge/hypot(x/limit,z));
      return {x:x*k,y:-z*k,r,z:0};
    };
    const center=point(x,z,r*.94);
    pool.add(center,point(x-p.slide*.79,z-.062*rush,r*.76));
    const crush=p.mass*(1-ease(t/.066));
    if(crush>.005)surface.add({x:center.x,y:floor+.015+.19*center.y+.28*crush,z,r:crush});
    if(p.mass<.031)return true;
    // The rim pushes out in unequal lobes. A few satellites rise briefly
    // from the contact ring and settle back onto their own wet footprints.
    const petals=p.drip?6:3;
    for(let j=0;j<petals;j++){
      const a=p.angle+j*tau/petals;
      const dx=Math.cos(a),dz=Math.sin(a);
      const len=r*rush*(.78+.24*Math.cos(a*3.62));
      const tip=point(x+dx*len,z+dz*len,.49*r);
      pool.add(center,tip);
      if(j%2||speed<2.3)continue;
      const hop=.128+.035*Math.sin(a);
      const q=min(1,t/hop),up=q*(1-q)*min(.47,p.mass*speed*1.18);
      const end=point(x+1.65*dx*len,z+1.52*dz*len,r*.158);
      if(t<hop){
        const air={x:end.x,y:floor+.015+.19*end.y+up,z:-end.y,r:p.mass*.29};
        surface.add(air);
        if(q<.4)surface.add(air,{x:tip.x,y:floor+.015+.19*tip.y,z:-tip.y,r:p.mass*(.5-q)});
      }else pool.add(end);
    }
    return true;
  }

  function film(s,surface,foot,t,visibility,projector){
    const r=(s.rich?.115:.094)*s.dose*visibility*ease(t/.054);
    const coat=r*(1-ease((t-.45)/1.06));
    if(coat<.004)return;
    const swell=coat*(1+.32*Math.sin(13*t)*exp(-4*t))*(1-.61*ease((t-.14)/.59));
    const root={x:s.x,y:s.y,z:.02,r:swell};
    // A small, uneven crown spreads over the jagged lip. Most of it drains
    // down the near surface; a thin coating remains on the fracture.
    for(let i=0;i<5;i++){
      const a=s.side*.34+i*tau/5;
      const width=swell*(.85+.24*Math.sin(i*4.53));
      surface.add(root,{x:s.x+width*Math.cos(a),y:s.y+.61*width*Math.sin(a),z:.016,r:swell*.53});
    }
    const drain=ease((t-.075)/(s.rich?.91:.66));
    // Flow clings to the front until the underside turns away from us. A
    // pendant drop releases there rather than painting across empty air.
    let run=min(max(0,s.y-foot-coat*.55),(.36+.24*s.dose)*drain);
    const offset=u=>u*(s.normal.x*.147+.046*Math.sin(13*u)*s.side);
    if(projector&&run>.025){
      let z=depthAt(projector,s.ox,s.oy);
      for(let v=.024;v<=run;v+=.024){
        const next=depthAt(projector,s.ox+offset(v),s.oy-v);
        if(!isFinite(next)||z-next>.17){run=max(0,v-.014);break;}
        z=next;
      }
    }
    const release=s.rich?.923:.71;
    const separate=ease((t-release+.14)/.14);
    if(t>=release&&!s.discharge&&run>.08&&s.visibility>.5){
      const y=s.y-run;
      s.discharge=true;
      s.parts.push({origin:{x:s.x+offset(run),y},vx:.12*s.side,vy:-.72,vz:.52,
        delay:t-.053,drag:1.88,life:0,rest:0,angle:rand(0,tau),mass:coat*.53,runoff:true});
    }
    let q=root;
    for(let i=1;i<=9;i++){
      const u=i/9,d=run*u*(1-.18*separate);
      const p={x:s.x+offset(d),
        y:s.y-d,z:.013,r:coat*(.5-.33*u+(.42-.35*separate)*pow8(u))};
      surface.add(q,p);q=p;
    }
  }

  function ligament(surface,s,p,head,t,root,life,visibility){
    // Lengthening draws down the cross-section. The waist breaks first,
    // and surface tension retracts each remaining half to its own endpoint.
    const progress=t/life;
    const neck=p.neck;
    const strain=hypot(head.x-root.x,head.y-root.y);
    const thin=1/sqrt(1+strain*(p.drip?1.52:2.25));
    const snap=max(ease((progress-.74)/.26),1-visibility);
    const waist=ease((progress-.34)/.48);
    const curve=(lo,hi,n)=>{
      let last;
      for(let i=0;i<=n;i++){
        const u=lo+(hi-lo)*i/n;
        const bow=4*u*(1-u)*ease(t/.12);
        const d=(u-neck)*4;
        const pinch=exp(-d*d);
        const width=(p.drip?1.31:1.08)-.73*u+.36*pow4(u);
        const r=p.mass*thin*width*max(.075,1-.97*waist*pinch)*ease(t/.043);
        const v={x:root.x+u*(head.x-root.x)+p.twist*bow,
          y:root.y+u*(head.y-root.y)+bow*(p.drip?.014:.064+.055*waist),
          z:root.z+u*(head.z-root.z)+.063*bow,r};
        if(last)surface.add(last,v);
        last=v;
      }
    };
    if(snap===0)curve(0,1,9);
    else if(snap<1){curve(0,neck*(1-snap),4);curve(neck+snap*(1-neck),1,4);}
  }

  function fly(s,surface,pool,dt,{floor,limit,projector,shell},top){
    let visible=true;
    if(s.anchor&&projector&&shell?.remaining){
      const p=projector.project(s.anchor);
      const z=depthAt(projector,p.x,p.y);
      visible=isFinite(z)&&z-p.z<.06;
    }
    // Turning the toy hides a wet patch on its far side. A separated
    // droplet is in world space, so turning cannot drag it back to the lip.
    s.visibility=clamp(s.visibility+(visible?dt:-dt)*14,0,1);
    const root={x:s.x,y:s.y,z:.025,r:.09};
    let active=s.age<1.58;
    film(s,surface,floor,s.age,s.visibility,shell?.remaining?projector:null);
    for(const p of s.parts){
      const t=s.age-p.delay;
      if(t<0)continue;
      if(!p.rest){
        if(!p.origin)p.origin={x:s.x,y:s.y};
        const hold=p.drip?(s.rich?.131:.078):0;
        const u=hold?max(0,t-hold+hold*exp(-t/hold)):t;
        const jet=(1-exp(-u*p.drag))/p.drag;
        const z=p.vz*(1-exp(-u*2.8))*.53;
        const expand=1+.13*z;
        const follow=p.runoff?0:(1-ease(t/(p.drip?.46:.19)))*s.visibility;
        const vx=p.vx*exp(-u*p.drag),vy=p.vy*exp(-u*p.drag)-10.7*u;
        const r=p.mass*expand*ease(t/(p.drip?.126:.065))*(1+.12*Math.sin(t*27)*exp(-t*4.25));
        const x=p.origin.x+(s.x-p.origin.x)*follow+p.vx*jet*expand;
        const y=p.origin.y+(s.y-p.origin.y)*follow+p.vy*jet-5.35*u*u;
        const foot=floor+.015-.19*z;
        const head={x:clamp(x,-limit+r,limit-r),y:clamp(y-.19*z,foot+r*.35,top-r),r,z};
        const life=p.life*(s.released?.95:1);
        if(t<life&&!p.torn){
          if(s.visibility<.1||hypot(s.x-s.origin.x,s.y-s.origin.y)>.48)p.torn=true;
          else ligament(surface,s,p,head,t,root,life,s.visibility);
        }
        if(y-.19*z<=foot+r*.36&&t>.058&&vy<0){
          p.rest=.0001;p.lx=head.x;p.lz=z;
          p.impact=vy;p.slide=vx*.074;
        }else{
          // A jet tip stretches along its current velocity. The ellipsoid
          // rounds as it slows and leaves a thin tail during acceleration.
          const stretch=clamp(p.life&&t<life?.016:.036,0,.98*r/max(.01,hypot(vx,vy)));
          const tail={x:head.x-vx*stretch,y:head.y-vy*stretch,z:z-.021,r:r*.66};
          surface.add(head,tail);
          active=true;
        }
      }
      if(p.rest&&deposit(pool,surface,p,dt,limit,floor))active=true;
    }
    return active;
  }
  return class Syrup{
    constructor(palette){
      this.palette=palette;this.streams=[];
      this.surface=new Surface(palette);
      this.pool=new Surface(palette,true);
    }
    get active(){return this.streams.length!==0;}
    bind(s,clay,x,y){
      // Prefer near-surface material at the rupture over buried layers.
      const near=[],scores=[];
      for(const b of clay.beads){
        const score=(b.x-x)**2+(b.y-y)**2-.041*(b.z??b.front??0);
        if(near.length===4&&score>=scores[3])continue;
        let n=0;
        while(n<near.length&&score>=scores[n])n++;
        scores.splice(n,0,score);near.splice(n,0,b);
        if(near.length>4){near.pop();scores.pop();}
      }
      s.pins=near.map(b=>({b,x:b.x,y:b.y}));s.ox=x;s.oy=y;
    }
    rebind(clay){
      for(const s of this.streams)this.bind(s,clay,0,clay.cy);
    }
    spill(x,y,amount,clay){
      const same=this.streams.find(s=>s.age<.065&&hypot(x-s.ox,y-s.oy)<.16);
      if(same)return same;
      const s={age:0,released:false,dose:clamp(amount,.78,1.12),visibility:1};
      this.bind(s,clay,x,y);this.streams.push(s);
      if(this.streams.length>4)this.streams.shift();
      return s;
    }
    draw(ctx,dt,scene){
      if(!this.active)return;
      const {transform,cy,zoom,exposed,floor,limit,slow}=scene;
      const [a,b,c,d,tx,ty]=transform,top=cy+1.06/zoom;
      this.streams=this.streams.filter(s=>{
        let dx=0,dy=0;
        for(const pin of s.pins){dx+=pin.b.x-pin.x;dy+=pin.b.y-pin.y;}
        const mobility=ease((exposed-.28)/.65)/max(1,s.pins.length);
        const px=s.ox+dx*mobility,py=cy-s.oy-dy*mobility;
        s.x=clamp(a*px+c*py+tx*2.68/zoom,-limit+.045,limit-.045);
        s.y=clamp(cy-b*px-d*py-ty*2.68/zoom,floor+.07,top-.04);
        if(!s.parts)launch(s,scene,top);
        s.age+=dt;
        return fly(s,this.surface,this.pool,dt,scene,top);
      });
      ctx.save();
      ctx.translate(0,floor+.015);ctx.scale(1,.19);
      this.pool.render(ctx,slow);
      ctx.restore();
      this.surface.render(ctx,slow);
    }
  };
})();
