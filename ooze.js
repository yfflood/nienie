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

  // The front and back intersections of a camera ray with a tapered
  // swept sphere are analytic. Unlike a projected stroke this keeps the
  // underside of a curving jet, and orders overlaps by real camera depth.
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
    allocate(w,h){
      if(this.field&&w<=this.canvas.width&&h<=this.canvas.height)return;
      const width=this.canvas.width=max(this.canvas.width,Math.ceil(w/80)*80);
      const height=this.canvas.height=max(this.canvas.height,Math.ceil(h/80)*80);
      const volume=()=>new Float32Array(width*height);
      this.field=volume();this.front=volume();this.back=volume();this.tmp=volume();
      this.left=new Uint16Array(height);this.right=new Uint16Array(height);
      this.pixels=this.ctx.createImageData(width,height);
    }
    raster(x0,y1,res,stride){
      const {field,front,back,left,right}=this;
      for(const [a,b] of this.parts){
        const ax=(a.x-x0)*res,ay=(y1-a.y)*res,ar=a.r*res;
        const bx=(b.x-x0)*res,by=(y1-b.y)*res,br=b.r*res;
        const dx=bx-ax,dy=by-ay,dr=br-ar,az=a.z*res,dz=(b.z-a.z)*res;
        const m=dx*dx+dy*dy-dr*dr,invM=m>.0001?1/m:0;
        const l=Math.floor(min(ax-ar,bx-br))-2,r=Math.ceil(max(ax+ar,bx+br))+2;
        const top=Math.floor(min(ay-ar,by-br))-2,bot=Math.ceil(max(ay+ar,by+br))+2;
        const k=max(.6,min(4,min(ar,br)*.19)),blend=.18/k;
        for(let j=top;j<=bot;j++){
          left[j]=min(left[j],l);right[j]=max(right[j],r);
          const v=j-ay;
          for(let i=l,u=j*stride+i;i<=r;i++,u++){
            const x=i-ax,c=ar*ar-x*x-v*v,beta=x*dx+v*dy+ar*dr;
            const t=invM?sat(beta*invM):+(dr>0);
            const f=c+t*(2*beta-t*m),rad=ar+t*dr;
            if(f< -3*rad-1)continue;
            const d=f/(2*rad+.01);
            let hi,lo;
            if(invM&&abs(dz)>.0001){
              const t0=beta*invM;
              const dT=dz*sqrt(max(0,(c+beta*t0)*invM/(m+dz*dz)));
              const near=sat(t0+dT),far=sat(t0-dT);
              hi=az+near*dz+sqrt(max(0,c+near*(2*beta-near*m)));
              lo=az+far*dz-sqrt(max(0,c+far*(2*beta-far*m)));
            }else if(!invM&&abs(dz)>.0001){
              // A nearly head-on segment projects one cap inside the other.
              // Solve the ray/cone quadratic in depth for both other hits.
              const za=c>=0?sqrt(c):0,zb=sqrt(max(0,c+2*beta-m));
              hi=az+max(c>=0?za:-1e4,c+2*beta>=m?dz+zb:-1e4);
              lo=az+min(c>=0?-za:1e4,c+2*beta>=m?dz-zb:1e4);
              const den=m+dz*dz,disc=beta*beta+m*c;
              if(den>0&&disc>=0&&m<-.0001){
                const offset=abs(dz)*sqrt(disc/den);
                for(const q of [(beta-offset)/m,(beta+offset)/m]){
                  if(q>0&&q<1){
                    const v=az+q*dz+(q*m-beta)/dz;
                    hi=max(hi,v);lo=min(lo,v);
                  }
                }
              }
              if(hi<lo)hi=lo=az+t*dz;
            }else{
              const z=sqrt(max(0,f));
              hi=az+z;lo=az-z;
            }
            const diff=hi-front[u];
            if(d<-.4&&field[u]>.1)continue;
            if(diff>k+2||field[u]<-1){
              front[u]=hi;back[u]=lo;
              field[u]=max(field[u],d);
            }else if(diff>=-k-2||hi>=back[u]-k){
              const joint=max(0,k-abs(diff)),over=max(0,k-abs(d-field[u]));
              front[u]=max(hi,front[u])+joint*joint*blend;
              back[u]=min(lo,back[u]);
              field[u]=max(field[u],d)+over*over*blend*.6;
            }
          }
        }
      }
      this.parts.length=0;
    }
    shadow(ctx,scene){
      // Project the liquid towards the wax, along the studio key light.
      // Use the shell depth as the receiver: a flying drop cannot cast a
      // halo on empty sky. Separation controls the width of the penumbra.
      const frame=scene.projector;
      if(!frame||!scene.shell?.remaining)return;
      if(!this.shadowMap){
        const canvas=document.createElement('canvas');
        canvas.width=canvas.height=256;
        this.shadowMap=canvas.getContext('2d');
        this.ink=this.shadowMap.createImageData(256,256);
      }
      const {depth}=frame,{data}=this.ink;
      data.fill(0);
      const [a,b,c,e,tx,ty]=scene.transform,det=a*e-b*c;
      if(abs(det)<.01)return;
      const ox=tx*2.68/scene.zoom,oy=scene.cy-ty*2.68/scene.zoom;
      for(const [start,end] of this.parts){
        const dx=end.x-start.x,dy=end.y-start.y;
        const n=min(7,Math.ceil(hypot(dx,dy)/max(.019,start.r*.73)));
        for(let j=0;j<=n;j++){
          const t=n?j/n:0,sx=start.x+t*dx-ox,sy=oy-start.y-t*dy;
          const x=(1.25+(e*sx-c*sy)/det)*scale,y=(1.6-scene.cy+(a*sy-b*sx)/det)*scale;
          const z=start.z+t*(end.z-start.z),r=(start.r+t*(end.r-start.r))*scale;
          if(r<.5)continue;
          const loX=max(0,Math.floor(x-r-2)),hiX=min(255,Math.ceil(x+r+23));
          const loY=max(0,Math.floor(y-r-2)),hiY=min(255,Math.ceil(y+r+30));
          for(let v=loY;v<=hiY;v++)for(let u=loX,k=v*256+u;u<=hiX;u++,k++){
            const gap=z-depth[k];
            if(gap<-.04||gap>.99)continue;
            const h=max(0,gap),du=u+.5-x-h*15,dv=v+.5-y-h*21;
            const pen=1.7+11*h,radius=r+pen;
            const d2=du*du+dv*dv;
            if(d2>radius*radius)continue;
            const f=ease((radius-sqrt(d2))/(2*pen));
            const opacity=112*f*r/(r+pen)*(1-.71*h);
            if(opacity>data[k*4+3]){
              data[k*4]=80;data[k*4+1]=24;data[k*4+2]=23;data[k*4+3]=opacity;
            }
          }
        }
      }
      this.shadowMap.putImageData(this.ink,0,0);
      ctx.save();
      ctx.transform(a,-b,c,-e,ox+c*scene.cy,oy-e*scene.cy);
      ctx.drawImage(this.shadowMap.canvas,-1.25,-1.6,2.5,2.5);
      ctx.restore();
    }
    render(ctx,slow,scene){
      if(!this.parts.length)return;
      if(!this.ground)this.shadow(ctx,scene);
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      const res=slow?150:this.ground?180:clamp(ctx.getTransform().a*1.17,215,310);
      for(const pair of this.parts)for(const p of pair){
        x0=min(x0,p.x-p.r);x1=max(x1,p.x+p.r);
        y0=min(y0,p.y-p.r);y1=max(y1,p.y+p.r);
      }
      x0=(Math.floor(x0*res)-4)/res;y1=(Math.ceil(y1*res)+4)/res;
      const w=Math.ceil((x1-x0)*res)+6,h=Math.ceil((y1-y0)*res)+6;
      this.allocate(w,h);
      const {field:d,front,back,tmp,left,right}=this,stride=this.canvas.width,px=this.pixels.data;
      d.fill(-1e4,0,stride*h);front.fill(-1e4,0,stride*h);
      left.fill(w,0,h);right.fill(0,0,h);px.fill(0,0,stride*h*4);
      this.raster(x0,y1,res,stride);
      // Bilateral normal smoothing removes segment rings. Do not blend
      // the far sheet into the silhouette of a crossing drop.
      for(const off of [1,stride]){
        const src=off===1?front:tmp,dst=off===1?tmp:front;
        for(let j=1;j<h-1;j++){
          for(let k=j*stride+left[j],end=j*stride+right[j];k<=end;k++){
            if(d[k]<-1)continue;
            const mid=src[k];
            let sum=0,n=5;
            for(let i=-2;i<=2;i++){
              if(!i)continue;
              const p=k+i*off;
              if(d[p]<-1)continue;
              const delta=src[p]-mid,weight=(abs(i)===1?4:1)*max(0,1-delta*delta*.014);
              sum+=weight*delta;n+=weight;
            }
            dst[k]=mid+sum/n;
          }
        }
      }
      const [base,dark,light]=this.colors;
      const proj=!this.ground&&scene.shell?.remaining&&scene.projector;
      const [a,b,c,e,tx,ty]=scene.transform,det=a*e-b*c;
      const ox=tx*2.68/scene.zoom,oy=scene.cy-ty*2.68/scene.zoom;
      const receivers=scene.shell?.depths;
      const depthScale=1/res;

      for(let j=1;j<h-1;j++)for(let i=left[j],u=j*stride+i;i<=right[j];i++,u++){
        const f=d[u];if(f<=-.54)continue;
        const z0=front[u];
        let contact=0;
        if(proj&&abs(det)>.01){
          const sx=x0+i*depthScale-ox,sy=oy-y1+j*depthScale;
          const wx=(e*sx-c*sy)/det,wy=scene.cy-(a*sy-b*sx)/det;
          const cell=Math.floor((1.25+wx)*scale)+256*Math.floor((1.6-wy)*scale);
          if(wx>=-1.25&&wx<1.25&&wy<=1.6&&wy>-.9){
            const z=proj.depth[cell]-.023*(receivers?.[scene.shell.owners[cell]]||0);
            const gap=z0*depthScale-z;
            if(gap<-.019)continue;
            if(isFinite(gap)){
              contact=sat(1-gap*6);

            }
          }
        }
        const l=front[u-1],r=front[u+1],top=front[u-stride],bot=front[u+stride];
        const dx=(abs(l-z0)<7?l-z0:z0-r)+(abs(r-z0)<7?z0-r:l-z0);
        const dy=(abs(bot-z0)<7?bot-z0:z0-top)+(abs(top-z0)<7?z0-top:bot-z0);
        const inv=1/sqrt(dx*dx+dy*dy+4),x=dx*inv,y=dy*inv,z=2*inv;
        const edge=1-z,rim=edge*edge;
        const thickness=sat((z0-back[u])*depthScale*5.3);
        const key=sat(.32-.48*x+.56*y+.29*z);
        // Deep regions absorb more blue and green. Backlit thin rims
        // transmit light, with a dark refracted band inside the meniscus.
        const caustic=pow4(sat(.43*x-.77*y+.46*z));
        const transmission=sat(.54*caustic+.26*pow4(key)+.25*(1-thickness)+.14*rim);
        const lit=sat(.59*key+.39*z+.125-.17*thickness-.11*contact);
        const lobe=pow8(sat(-.41*x+.51*y+.756*z));
        const side=pow8(sat(.792*x+.12*y+.594*z));
        const u1=.81*x+.59*y,v1=.81*y-.59*x;
        const panel=pow4((u1+.017)/.297)+pow4((v1-.64)/.091);
        const strip=pow4((x-.75+.073*y)/.053)+pow4((y-.21)/.26);
        const glint=sat(.29*lobe*lobe+.94/(1+panel*panel)+.62/(1+strip*strip)+
          .22*pow4(side)+.24*rim+.63*pow8(pow8(sat(-.68*x+.203*y+.705*z))));
        const shade=.24*edge+.17*thickness*(1-key)+.09*contact;
        for(let ch=0;ch<3;ch++){
          const body=dark[ch]+(base[ch]-dark[ch])*lit;
          const glow=body+(light[ch]-body)*transmission-(body-.76*dark[ch])*shade;
          px[u*4+ch]=glow+(255-glow)*glint;
        }
        px[u*4+3]=sat(.54+f)*min(255,180+65*thickness+52*glint+28*edge);
      }
      this.ctx.putImageData(this.pixels,0,0,0,0,w,h);
      this.last={x0,y1,res,w,h};
      this.blit(ctx);
    }
    blit(ctx){
      const {x0,y1,res,w,h}=this.last;
      ctx.save();ctx.translate(x0,y1);ctx.scale(1/res,-1/res);
      if(this.ground){
        ctx.shadowColor='#6a30276b';ctx.shadowOffsetX=1;
        ctx.shadowOffsetY=1.7;ctx.shadowBlur=2;
      }
      ctx.drawImage(this.canvas,0,0,w,h,0,0,w,h);ctx.restore();
    }
  }

  function launch(s,{projector,pressure,slow,limit,name},top){
    const n=s.normal??slope(projector,s.ox,s.oy);
    const rich=s.rich=s.ball?s.tray.item.sound!=='fruit':['蜂蜜','奶黄','蜜薯','咸蛋黄','焦糖','蛋黄'].includes(name);
    const power=(slow?.67:1)*(.79+.25*pressure)*s.dose;
    const side=abs(n.x)>.12?Math.sign(n.x):Math.random()<.5?1:-1;
    s.normal=n;s.side=side;s.parts=[];s.origin={x:s.x,y:s.y,z:s.z};
    // Break one thick leading surge into an uneven rim and a few faster
    // satellites. A constricted outlet deflects outward impulse forwards.
    function jet(vx,vy,vz,mass,delay,life,role='spray'){
      const drip=role==='drip',lead=role==='crest',r=mass*s.dose;
      vx=(vx+(drip?.38:1.32)*n.x)*power;
      vy=(vy+(drip?.37:1.33)*n.y)*power;
      const free=max(.015,limit-Math.sign(vx)*s.x-r*1.4-.05);
      const up=max(.01,top-s.y-r-.03);
      const drag=drip?2.38:rich?2.11:1.83;
      const horizontal=min(abs(vx),free*drag*1.34),vertical=min(vy,sqrt(23*up)+.75*up);
      const impulse=sqrt(max(0,vx*vx+vy*vy-horizontal*horizontal-vertical*vertical));
      s.parts.push({vx:Math.sign(vx)*horizontal,vy:vertical,drag,
        vz:min(3.74,(vz+.64*n.z)*power+impulse*.47),delay,
        mass:r,drip,lead,rest:0,neck:rand(.42,.69),twist:rand(.066,.157)*(vx<0?-1:1),
        life:life*(rich?1.12:.82)*(slow?.88:1),angle:rand(0,tau)});
    }
    jet(side*rand(1.38,2.03),rand(2.95,3.46),2.18,rich?.078:.068,.006,.355,'crest');
    jet(side*rand(.18,.67),rand(-1.14,-.57),.28,rich?.113:.069,.018,.513,'drip');
    jet(-side*rand(2.12,2.85),rand(.85,1.97),.91,rich?.054:.047,.017,.262);
    jet(side*rand(2.15,3.24),rand(-.95,.11),1.19,.038,.041,.213);
    if(!slow){
      jet(-side*rand(.25,.95),rand(3.26,4.14),.79,.031,.023,.195);
      // The outside of the crest draws a fast offshoot. Keep it joined
      // to the moving sheet until the rim pinches off, not to the outlet.
      const lead=s.parts[0];
      jet(side*rand(2.69,3.21),rand(1.92,2.58),2.30,.039,.024,.219);
      s.parts[s.parts.length-1].parent=lead;
    }
    for(let i=0;i<(slow?2:rich?6:10);i++){
      const a=rand(.05,2.7),v=rand(3.24,5.67);
      jet(Math.sin(a)*v*(i%3===1?-side:side),Math.cos(a)*v,rand(.74,2.76),
          rand(.011,.025),rand(.035,.096),0);
    }
  }

  // Puddles remain in board coordinates. Merge spread footprints in plan
  // view before foreshortening them into the shallow ellipse of the board.
  function deposit(pool,surface,p,dt,limit,floor,gutter){
    const t=p.rest+=dt,death=.93+.25*sat(p.mass*9);
    if(t>death)return false;
    const fade=1-ease((t-death*.52)/(death*.48));
    const rush=1-exp(-t*23);
    const speed=abs(p.impact);
    const r=p.mass*(.9+(1.01+speed*.066)*rush+.18*Math.sin(t*28)*exp(-9*t))*fade;
    let x=p.lx+p.slide*rush;
    const z=p.lz+.038*rush,aspect=gutter?.aspect??.19;
    if(gutter){
      // The sloping seam guides runoff to the low pocket of a tilted bag.
      const w=max(0,gutter.width-r);
      x+=(clamp(x,gutter.mid-w,gutter.mid+w)-x)*rush;
    }
    const point=(x,z,r)=>{
      const edge=max(.18,.963-r/limit);
      const k=min(1,edge/hypot(x/limit,z));
      return {x:x*k,y:-z*k,r,z:0};
    };
    const center=point(x,z,r*.94);
    pool.add(center,point(x-p.slide*.79,z-.062*rush,r*.76));
    const crush=p.mass*(1-ease(t/.066));
    if(crush>.005)surface.add({x:center.x,y:floor+.015+aspect*center.y+.28*crush,z,r:crush});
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
        const air={x:end.x,y:floor+.015+aspect*end.y+up,z:-end.y,r:p.mass*.29};
        surface.add(air);
        if(q<.4)surface.add(air,{x:tip.x,y:floor+.015+aspect*tip.y,z:-tip.y,r:p.mass*(.5-q)});
      }else pool.add(end);
    }
    return true;
  }

  function film(s,surface,foot,t,visibility,projector){
    const r=(s.rich?.115:.094)*s.dose*visibility*ease(t/.054);
    const coat=r*(1-ease((t-.45)/1.06));
    if(coat<.004)return;
    const swell=coat*(1+.32*Math.sin(13*t)*exp(-4*t))*(1-.61*ease((t-.14)/.59));
    const root={x:s.x,y:s.y,z:s.z+.019,r:swell};
    // A small, uneven crown spreads over the jagged lip. Most of it drains
    // down the near surface; a thin coating remains on the fracture.
    for(let i=0;i<5;i++){
      const a=s.side*.34+i*tau/5;
      const width=swell*(.85+.24*Math.sin(i*4.53));
      surface.add(root,{x:s.x+width*Math.cos(a),y:s.y+.61*width*Math.sin(a),z:s.z+.016,r:swell*.53});
    }
    const drain=ease((t-.075)/(s.rich?.91:.66));
    // Flow clings to the front until the underside turns away from us. A
    // pendant drop releases there rather than painting across empty air.
    let run=min(max(0,s.y-foot-coat*.55),(s.ball?s.ball.r*1.37:.36+.24*s.dose)*drain);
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
      s.parts.push({origin:{x:s.x+offset(run),y,z:s.z},vx:.12*s.side,vy:-.72,vz:.52,
        delay:t-.053,drag:1.88,life:0,rest:0,angle:rand(0,tau),mass:coat*.53,runoff:true});
    }
    let q=root;
    for(let i=1;i<=9;i++){
      const u=i/9,d=run*u*(1-.18*separate);
      const local=projector?depthAt(projector,s.ox+offset(d),s.oy-d):s.z;
      const z=isFinite(local)?local+.012:s.z;
      const p={x:s.x+offset(d),y:s.y-d,z,
        r:coat*(.5-.33*u+(.42-.35*separate)*pow8(u))};
      surface.add(q,p);q=p;
    }
  }

  function ligament(surface,s,p,head,t,root,life,visibility){
    // Surface tension narrows the waist, then reels both torn ends back.
    // A front sheet thickens along one edge and curls under its own weight.
    const progress=t/life,neck=p.neck;
    const strain=hypot(head.x-root.x,head.y-root.y,head.z-root.z);
    const thin=1/sqrt(1+strain*(p.drip?1.25:2.03));
    const snap=max(ease((progress-.72)/.28),1-visibility);
    const waist=ease((progress-.28)/.58);
    const dx=head.x-root.x,dy=head.y-root.y,dz=head.z-root.z;
    const curve=(lo,hi,n)=>{
      let last,lip;
      for(let i=0;i<=n;i++){
        const u=lo+(hi-lo)*i/n;
        const bow=4*u*(1-u)*ease(t/.15)*min(1,strain*2.73)*(p.parent?.26:1);
        const d=(u-neck)*3.78,pinch=exp(-d*d);
        const width=(p.drip?1.35:p.lead?1.49:p.parent?.82:1.13)-.82*u+.29*pow4(u);
        const r=p.mass*thin*width*max(.056,1-.98*waist*pinch)*ease(t/.05);
        const curl=p.drip?.25:1;
        const v={x:root.x+u*dx-p.twist*bow*curl*(1.41-u),
          y:root.y+u*dy+bow*(p.drip?.025:.065+.125*waist),
          z:root.z+u*dz+(.043+.093*u)*bow*curl,r};
        if(last)surface.add(last,v);
        if(p.lead&&snap===0){
          const skirt=r*bow*1.62*(1-waist);
          const edge={x:v.x+s.side*skirt,y:v.y-skirt*.51,z:v.z-skirt*.45,r:r*.77};
          if(lip)surface.add(lip,edge);
          lip=edge;
        }
        last=v;
      }
    };
    if(snap===0)curve(0,1,p.lead?13:9);
    else if(snap<1){curve(0,neck*(1-snap),5);curve(neck+snap*(1-neck),1,5);}
  }

  function fly(s,surface,pool,dt,{floor,limit,projector,shell,gutter},top,kept){
    let visible=!s.ball||s.normal.z>-.15;
    if(s.anchor&&projector&&shell?.remaining){
      const p=projector.project(s.anchor);
      const z=depthAt(projector,p.x,p.y);
      visible=isFinite(z)&&z-p.z<.06;
    }
    // Turning the toy hides a wet patch on its far side. A separated
    // droplet is in world space, so turning cannot drag it back to the lip.
    s.visibility=clamp(s.visibility+(visible?dt:-dt)*14,0,1);
    const root={x:s.x,y:s.y,z:s.z+.018,r:.09};
    let active=s.age<1.58;
    film(s,surface,floor,s.age,s.visibility,shell?.remaining?projector:null);
    for(const p of s.parts){
      if(p.settled)continue;
      const t=s.age-p.delay;
      if(t<0)continue;
      if(!p.rest){
        if(!p.origin)p.origin={x:s.x,y:s.y,z:s.z};
        const hold=p.drip?(s.rich?.131:.078):0;
        const u=hold?max(0,t-hold+hold*exp(-t/hold)):t;
        const jet=(1-exp(-u*p.drag))/p.drag;
        const follow=p.runoff?0:(1-ease(t/(p.drip?.46:.19)))*s.visibility;
        const forward=p.vz*(1-exp(-u*2.8))*.393;
        const z=p.origin.z+(s.z-p.origin.z)*follow+forward;
        const expand=1/(1-.235*min(1.41,forward));
        const vx=p.vx*exp(-u*p.drag),vy=p.vy*exp(-u*p.drag)-10.7*u;
        const r=p.mass*expand*ease(t/(p.drip?.124:.069))*(1+.13*Math.sin(t*31)*exp(-t*5));
        const x=p.origin.x+(s.x-p.origin.x)*follow+p.vx*jet*(1+.12*forward);
        const y=p.origin.y+(s.y-p.origin.y)*follow+p.vy*jet-5.35*u*u;
        const landing=s.ball?clamp(z*.19,-.31,.15):clamp(z*.65,-.86,.83);
        const foot=floor+.015-(gutter?.aspect??.19)*landing;
        const head={x:clamp(x,-limit+r,limit-r),y:clamp(y-.14*forward,foot+r*.35,top-r),r,z};
        const life=p.life*(s.released?.95:1);
        if(p.lead){
          const spread=ease(t/.116)*(1-ease((t-.20)/.13));
          const w=.61+.19*spread;
          p.fork={x:root.x+(head.x-root.x)*w+s.side*.02*spread,
            y:root.y+(head.y-root.y)*w+.046*spread,z:root.z+(z-root.z)*w+.05*spread};
        }
        if(t<life&&!p.torn){
          if(s.visibility<.1||hypot(s.x-s.origin.x,s.y-s.origin.y)>.48||p.parent?.rest)p.torn=true;
          else ligament(surface,s,p,head,t,p.parent?.fork??root,life,s.visibility);
        }
        if(y-.14*forward<=foot+r*.36&&t>.058&&vy<0){
          p.rest=.0001;p.lx=head.x;p.lz=landing;
          p.impact=vy;p.slide=vx*.074;
        }else{
          // A jet tip stretches along its current velocity. The ellipsoid
          // rounds as it slows and leaves a thin tail during acceleration.
          const stretch=min(p.drip?.029:p.lead?.056:.032,1.52*r/max(.01,hypot(vx,vy)));
          const tail={x:head.x-vx*stretch,y:head.y-vy*stretch,
            z:z-p.vz*exp(-u*2.8)*stretch,r:r*(p.drip?.77:p.lead?.8:.60)};
          surface.add(head,tail);
          active=true;
        }
      }
      if(!p.rest)continue;
      if(kept&&p.rest>=.44){
        // Freeze only the footprint, never a jet or its moving source.
        // Store no references to the mesh or the hand that opened it.
        p.settled=true;
        const {lx,lz,mass,slide,impact,angle,drip}=p;
        if(mass>.018)kept.push({lx,lz,mass,slide,impact,angle,drip,rest:.45});
      }else if(deposit(pool,surface,p,dt,limit,floor,gutter))active=true;
    }
    return active;
  }
  return class Syrup{
    constructor(palette){
      this.palette=palette;this.streams=[];
      this.kept=[];
      this.surface=new Surface(palette);
      this.pool=new Surface(palette,true);
    }
    get visible(){return this.streams.length>0||this.kept.length>0;}
    get active(){return this.streams.length>0||!!(this.kept.length&&!window.Mix?.keepJuice);}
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
    burst(ball,tray){
      const f=ball.fracture;
      if(!f||ball.depth!==3||this.streams.some(s=>s.ball===ball))return;
      this.tray=tray;
      // A rupture lives on the rotating pearl; released drops then travel
      // independently down the clear front wall of the bag.
      const m=tray.view,axis=[];
      for(let i=0;i<9;i+=3)axis.push(f.nx*m[i]+f.ny*m[i+1]+f.nz*m[i+2]);
      const s={ball,tray,axis,age:0,visibility:1,dose:clamp(ball.r*3.33,.56,.73)};
      this.streams.push(s);
      if(this.streams.length>5)this.streams.shift();
      return s;
    }
    pocket(tray){
      if(this.gutter&&tray.rim===this.gutter.rim)return this.gutter;
      // Test the actual projected bag silhouette. Its lowest usable stretch
      // can move sideways when viewed from an angle.
      const floor=(tray.pocket?.floor??min(...tray.balls.map(b=>b.y-b.r)))+.064;
      let l=1,r=-1;
      if(tray.rim)for(let i=-24;i<=24;i++){
        const x=i*.045;
        if(this.pool.ctx.isPointInPath(tray.rim,x,-floor)){l=min(l,x);r=max(r,x);}
      }
      return this.gutter={rim:tray.rim,floor,mid:(l+r)*.5,width:max(.17,(r-l)*.49),aspect:.33};
    }
    draw(ctx,dt,scene){
      if(!this.visible)return;
      const tray=this.tray;
      if(tray){
        ctx.save();
        if(tray.rim){
          ctx.scale(1,-1);ctx.clip(tray.rim);ctx.scale(1,-1);
        }
        const gutter=this.pocket(tray);
        scene={...scene,floor:gutter.floor,limit:1.02,gutter};
      }
      const {transform,cy,zoom,exposed,floor,limit,slow}=scene;
      const [a,b,c,d,tx,ty]=transform,top=cy+1.06/zoom;
      const keep=!!window.Mix?.keepJuice;
      const reuse=keep&&!this.streams.length&&this.pool.last&&this.lastLimit===limit&&this.lastRim===tray?.rim;
      this.streams=this.streams.filter(s=>{
        if(s.ball){
          const {ball,axis}=s,m=tray.view;
          const component=k=>m[k]*axis[0]+m[k+3]*axis[1]+m[k+6]*axis[2];
          s.normal={x:component(0),y:component(1),z:component(2)};
          s.ox=s.x=ball.x+ball.r*s.normal.x;
          s.oy=s.y=ball.y+ball.r*s.normal.y;
          s.z=ball.z+ball.r*s.normal.z;
          if(!s.parts)launch(s,scene,top);
          s.age+=dt;
          return fly(s,this.surface,this.pool,dt,scene,top,keep?this.kept:null);
        }
        let dx=0,dy=0;
        for(const pin of s.pins){dx+=pin.b.x-pin.x;dy+=pin.b.y-pin.y;}
        const mobility=ease((exposed-.28)/.65)/max(1,s.pins.length);
        const px=s.ox+dx*mobility,py=cy-s.oy-dy*mobility;
        s.x=clamp(a*px+c*py+tx*2.68/zoom,-limit+.045,limit-.045);
        s.y=clamp(cy-b*px-d*py-ty*2.68/zoom,floor+.07,top-.04);
        if(s.anchor&&scene.projector&&scene.shell?.remaining){
          s.z=scene.projector.project(s.anchor).z;
        }else if(s.z===undefined){
          const z=scene.projector?depthAt(scene.projector,s.ox,s.oy):0;
          s.z=isFinite(z)?z:0;
        }
        if(!s.parts)launch(s,scene,top);
        s.age+=dt;
        return fly(s,this.surface,this.pool,dt,scene,top,keep?this.kept:null);
      });
      ctx.save();
      ctx.translate(0,floor+.015);ctx.scale(1,scene.gutter?.aspect??.19);
      if(reuse)this.pool.blit(ctx);
      else{
        if(this.kept.length>112)this.kept.splice(0,this.kept.length-112);
        if(this.kept.length){
          this.kept=this.kept.filter(p=>deposit(this.pool,this.surface,p,keep?0:dt,limit,floor,scene.gutter));
        }
        this.pool.render(ctx,slow,scene);
        this.lastLimit=limit;
        this.lastRim=tray?.rim;
      }
      ctx.restore();
      this.surface.render(ctx,slow,scene);
      if(tray)ctx.restore();
    }
  };
})();
