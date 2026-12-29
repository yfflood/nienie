'use strict';
// The ribbon, bag and stick are scenery. Each pearl owns its fracture pattern,
// layer timer, spring and (once exposed) its own small particle simulation.
window.PearlTray=(()=>{
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=Math.PI*2;
  const circle=(ctx,x,y,r,fill)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=fill;ctx.fill();
  };
  const identity=[1,0,0,0,1,0,0,0,1];
  const turn=(m,x,y,z)=>[x*m[0]+y*m[3]+z*m[6],x*m[1]+y*m[4]+z*m[7],x*m[2]+y*m[5]+z*m[8]];
  // Orthographic projection, just like SugarToy. The bag has staggered
  // front and back rows, so it still has volume when turned edge-on.
  const rowsZ=[
    .102,-.14,.103,-.128,
    -.155,.073,.219,-.031,-.157,
    .17,-.082,-.237,.025,
    -.09,.189,.071,
    .075,-.081
  ];
  function place(b,m){
    const p=b.home;
    [b.x,b.y,b.z]=turn(m,p.x,p.y-.24,b.socketZ);
    b.y+=.24;
    if(!m[1]&&!m[7]&&m[4]===1)b.y=p.y;
  }
  // A surface point plus two tangent vectors. The two visible axes of
  // the transformed frame give exact local foreshortening on the sphere.
  function stamp(x,y,z=Math.sqrt(1-x*x-y*y)){
    const a=1/(1+z);
    return [1-x*x*a,-x*y*a,-x,-x*y*a,1-y*y*a,-y,x,y,z];
  }
  function decal(ctx,m,frame,draw){
    const [x,y,z]=turn(m,frame[6],frame[7],frame[8]);
    if(z<=0)return;
    const [ax,ay]=turn(m,frame[0],frame[1],frame[2]);
    const [bx,by]=turn(m,frame[3],frame[4],frame[5]);
    ctx.save();
    ctx.transform(ax,-ay,-bx,by,x,-y);
    ctx.globalAlpha*=Math.min(1,z*7);
    draw();ctx.restore();
  }
  // Resolve the normal analytically for every ray on a unit sphere.
  // Under orthographic projection it is independent of rotation. Cache
  // the studio lighting, while surface motifs and cracks turn in 3D.
  const lights=new Map();
  function sphere(b,coat){
    const key=b.color+coat;
    if(lights.has(key))return lights.get(key);
    const c=document.createElement('canvas'),s=b.r>.25?208:144;
    c.width=c.height=s;
    const ctx=c.getContext('2d'),image=ctx.createImageData(s,s),data=image.data;
    const [red,green,blue]=b.color.slice(1).match(/../g).map(v=>parseInt(v,16));
    const milk=Math.min(red,green,blue)/255;
    for(let i=0;i<s*s;i++){
      const x=(i%s+.5)*2/s-1,y=1-(Math.floor(i/s)+.5)*2/s,r=x*x+y*y;
      if(r>1)continue;
      const z=Math.sqrt(1-r),rim=(1-z)**2;
      const k=clamp((.52-.53*x+.72*y+.54*z)/1.52,0,1);
      const light=k*k*(3-2*k),bounce=Math.max(0,-y)**3;
      const u=x+.41,v=y-.54,a=(u*.8-v*.6),d=(u*.6+v*.8);
      const panel=1/(1+(a/.19)**4+(d/.067)**4);
      const gloss=.42*Math.exp(-11*(u*u+v*v))+.91*panel+
        .77*Math.exp(-540*((x+.63)**2+(y-.32)**2))+
        .53/(1+((x-.797+.11*y)/.045)**4+((y-.27)/.24)**4);
      const white=clamp(gloss*coat[0]*Math.min(1,3*z)+rim*.48,0,1);
      const wax=(1-.105*milk**3)*(1-white),sky=12*Math.max(0,x);
      data[i*4]=(red*(.64+.46*light+.27*bounce)+12+14*rim)*wax+255*white;
      data[i*4+1]=(green*(.51+.55*light+.19*bounce)+11+sky)*wax+254*white;
      data[i*4+2]=(blue*(.62+.38*light+.15*bounce)+13+sky*2)*wax+252*white;
      data[i*4+3]=Math.min(1,(1-r)*s*.24)*255;
    }
    ctx.putImageData(image,0,0);lights.set(key,c);return c;
  }
  function decorations(item,index){
    const a=index*2.41+.76;
    const evenly=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
    if(item.pearls.length===4){
      // Toasted sesame on both sides, with a scattering near the equator.
      return evenly(19,i=>{
        const z=1-(2*i+1)/19,r=Math.sqrt(1-z*z),q=a+i*2.4;
        return {frame:stamp(r*Math.sin(q),r*Math.cos(q),z),angle:q*.64,kind:'seed'};
      });
    }
    if(item.rainbow)return [{frame:stamp(.43*Math.cos(a),.43*Math.sin(a)),kind:'stripe'}];
    if(item.sound==='fruit')return [{frame:stamp(.42*Math.cos(a),.42*Math.sin(a)),angle:a,kind:'calyx'}];
    return evenly(7,i=>{
      const q=a+2.17*i,z=i<3?.855:i<5?.28:-.77,r=Math.sqrt(1-z*z);
      return {frame:stamp(r*Math.cos(q),-r*Math.sin(q),z),angle:q,kind:'flower',small:i%3!==0};
    });
  }
  function print(ctx,b,m){
    const oval=(x,y,w,h,color,r=0)=>{
      ctx.beginPath();ctx.ellipse(x,y,w,h,r,0,tau);ctx.fillStyle=color;ctx.fill();
    };
    for(const d of b.prints)decal(ctx,m,d.frame,()=>{
      if(d.angle)ctx.rotate(d.angle);
      if(d.kind==='seed'){
        oval(.013,.019,.05,.109,'#9d190eb0');
        oval(0,0,.042,.096,'#ffe697');oval(-.01,-.029,.019,.052,'#ffffd6');
      }else if(d.kind==='stripe'){
        for(let j=-1;j<=1;j++)oval(.11*j,.075*j,.04,.089,'#fff9e8bf',.48);
      }else if(d.kind==='calyx'){
        oval(0,0,.318,.288,'#1627656e');
        for(let j=0;j<5;j++){ctx.rotate(tau/5);oval(0,-.177,.092,.155,'#263171');}
        oval(0,0,.219,.19,'#151e54');oval(-.03,.05,.13,.077,'#4857a3');
      }else{
        if(d.small)ctx.scale(.52,.52);
        for(let j=0;j<4;j++){ctx.rotate(tau/4);oval(0,-.124,.085,.136,j%2?'#ffae17':'#ffcc29',.16);}
        oval(0,0,.047,.047,'#de7114');
      }
    });
  }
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
  function fractures(view,x,y){
    const inv=[view[0],view[3],view[6],view[1],view[4],view[7],view[2],view[5],view[8]];
    const frame=stamp(x,-y);
    for(let i=0;i<9;i+=3)[frame[i],frame[i+1],frame[i+2]]=turn(inv,frame[i],frame[i+1],frame[i+2]);
    const rays=[],rings=[[],[]],corners=[[],[]];
    const rnd=(lo,hi)=>lo+(hi-lo)*Math.random(),spin=rnd(0,tau);
    const point=(a,r,p=[0,0])=>[p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)];
    // Perturb the fracture in the tangent plane only once. The split lines
    // and the exposed walls share the very same points through a rotation.
    function segment(a,b,n){
      const dx=b[0]-a[0],dy=b[1]-a[1],bow=rnd(-.14,.14);
      const points=[];
      for(let j=1;j<n;j++){
        const t=(j+rnd(-.24,.24))/n;
        const k=bow*4*t*(1-t)+rnd(-.24,.24)/n;
        points.push([a[0]+dx*t-dy*k,a[1]+dy*t+dx*k]);
      }
      points.push(b);
      return points;
    }
    const count=Math.random()<.6?5:6;
    for(let i=0;i<count;i++){
      const angle=spin+(i+rnd(-.19,.19))*tau/count;
      const inner=point(angle,rnd(.36,.49)),outer=point(angle+rnd(-.21,.21),rnd(.66,.84));
      corners[0].push(inner);corners[1].push(outer);
      const end=point(angle+rnd(-.28,.28),rnd(1.04,1.62));
      const line=[[0,0],...segment([0,0],inner,5),...segment(inner,outer,4),...segment(outer,end,6)];
      rays.push({line,width:rnd(.015,.023),start:0});
      for(const j of [3,7,10]){
        if(Math.random()<.34)continue;
        const p=line[j],dir=angle+(Math.random()<.5?1:-1)*rnd(.52,1.29);
        const q=point(dir,rnd(.16,.39),p);
        rays.push({line:[p,...segment(p,q,4)],width:rnd(.007,.013),start:j/15});
      }
    }
    for(let k=0;k<2;k++)for(let i=0;i<count;i++){
      const p=corners[k][i],q=corners[k][(i+1)%count];
      const edge=segment(p,q,k?7:5);
      rings[k].push(...edge);
      if(Math.random()>.35)rays.push({line:[p,...edge],width:rnd(.006,.012),start:k?.68:.41});
    }
    return {frame,rays,rings,stage:1,depth:0,growth:.22};
  }
  // Build continuous, tapered ribbons in the projected tangent frame. A
  // small glint follows the side of each cleft facing the studio light.
  function fissures(ctx,m,surface,pressure){
    const haze=new Path2D(),shadow=new Path2D(),slit=new Path2D(),glint=new Path2D();
    const strip=(path,points,lo,hi,bias=0)=>{
      for(let j=0;j<points.length;j++){
        const p=points[j],k=lo+bias*Math.min(0,p.light);
        if(j===0)path.moveTo(p.x+p.nx*k,p.y+p.ny*k);
        else path.lineTo(p.x+p.nx*k,p.y+p.ny*k);
      }
      for(let j=points.length-1;j>=0;j--){
        const p=points[j],k=hi+bias*Math.max(0,p.light);
        path.lineTo(p.x+p.nx*k,p.y+p.ny*k);
      }
      path.closePath();
    };
    for(const {line,width,start} of m.rays){
      if(m.growth<=start)continue;
      const count=line.length-1,end=count*clamp((m.growth-start)/(start?Math.min(.25,1-start):1),0,1);
      const points=[];
      for(let j=0;j<=Math.ceil(end);j++){
        const [x,y]=line[j],t=j-end;
        const p=t>0?surface(x+(line[j-1][0]-x)*t,y+(line[j-1][1]-y)*t):surface(x,y);
        p.w=width*(1+.38*pressure)*Math.min(1,p.z*6)*Math.sqrt(Math.max(0,1-j/(end+.04)));
        points.push(p);
      }
      for(let j=0;j<points.length;j++){
        const p=points[j],a=points[j-1]||p,b=points[j+1]||p;
        const dx=b.x-a.x,dy=b.y-a.y,l=1/Math.max(.0001,Math.hypot(dx,dy));
        const nx=-dy*l,ny=dx*l;
        const w=p.w*Math.sqrt(Math.max(0,1-(nx*p.x+ny*p.y)**2));
        p.nx=w*nx;p.ny=w*ny;p.light=.57*nx+.82*ny;
      }
      for(let i=0;i<points.length;){
        if(points[i].z<=0){i++;continue;}
        const from=i;
        while(i<points.length&&points[i].z>0)i++;
        if(i-from<2)continue;
        const span=points.slice(from,i);
        strip(haze,span,-3.1,3.1);
        strip(shadow,span,-1.48,1.48);
        strip(glint,span,-1.04,1.04,1.18);
        strip(slit,span,-.87,.87);
      }
    }
    ctx.fillStyle='#fff9d926';ctx.fill(haze);
    ctx.fillStyle='#37132c67';ctx.fill(shadow);
    ctx.fillStyle='#fffaddc3';ctx.fill(glint);
    ctx.fillStyle='#301129c4';ctx.fill(slit);
  }
  // Project both lips of each torn wax layer in the same spherical
  // frame. Their parallax reveals the side wall when the ball turns.
  function crossSection(ctx,b,m,layer,surface){
    const shell=1-(layer-1)*.072;
    const wall=m.rings[m.depth-layer].map(([u,v])=>
      [surface(u,v,shell),surface(u*.925,v*.925,shell-.072)]);
    const floor=new Path2D(),lip=new Path2D();
    for(const [a,d] of wall){lip.lineTo(a.x,a.y);floor.lineTo(d.x,d.y);}
    floor.closePath();lip.closePath();
    ctx.save();ctx.clip(lip);
    const light=ctx.createRadialGradient(-.28,-.3,0,0,0,1);
    light.addColorStop(0,'#fffbea');light.addColorStop(.35,b.core);
    light.addColorStop(.71,b.color);light.addColorStop(1,b.chip);
    ctx.fillStyle=light;ctx.fill(lip);
    if(layer===2&&b.filling){
      const g=b.filling,h=g.half;
      ctx.drawImage(g.canvas,-h,-h,2*h,2*h);
    }
    for(let j=0;j<wall.length;j++){
      const [a,d]=wall[j],[c,e]=wall[(j+1)%wall.length];
      const dx=c.x-a.x,dy=c.y-a.y,lit=(.53*dy-.73*dx)/(Math.hypot(dx,dy)+.001);
      if(dx*(e.y-a.y)<dy*(e.x-a.x))continue;
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(c.x,c.y);
      ctx.lineTo(e.x,e.y);ctx.lineTo(d.x,d.y);ctx.closePath();
      ctx.fillStyle=layer===1?b.color:b.core;ctx.fill();
      ctx.fillStyle=lit>0?'#fffbec':'#411930';
      ctx.save();ctx.globalAlpha*=.08+Math.abs(lit)*(lit>0?.56:.51);
      ctx.fill();ctx.restore();
    }
    ctx.strokeStyle='#fff5d5a1';ctx.lineWidth=.027;ctx.stroke(lip);
    ctx.clip(floor);
    ctx.strokeStyle='#49183879';ctx.lineWidth=.026;ctx.stroke(floor);
    ctx.translate(.034,.045);
    ctx.strokeStyle='#35112e21';ctx.lineWidth=.127;ctx.stroke(floor);
    ctx.strokeStyle='#39173146';ctx.lineWidth=.070;ctx.stroke(floor);
    ctx.restore();
    ctx.clip(lip);ctx.clip(floor);
  }
  function wax(ctx,b,view){
    ctx.beginPath();ctx.arc(0,0,.988,0,tau);ctx.clip();
    ctx.lineJoin=ctx.lineCap='round';
    const pressure=clamp(b.compression,0,1);
    if(pressure>.01){
      const r=.46+.51*pressure;
      ctx.save();ctx.globalAlpha*=pressure;
      ctx.drawImage(well(),b.dx-r,b.dy-r,2*r,2*r);ctx.restore();
    }
    // At phone size a berry can be only 55 CSS pixels across. Supersample
    // just the fracture and filter the completed bevel in one pass. A
    // stationary cracked fruit can reuse it while its neighbours are held.
    if(!b.wax){
      const tile=document.createElement('canvas');
      tile.width=tile.height=b.r>.25?352:256;
      b.wax={tile,ctx:tile.getContext('2d')};
    }
    const cache=b.wax;
    if(!cache.still||cache.view!==view||b.hands.length||b.filling){
      const u=cache.tile.width/2;
      cache.ctx.setTransform(u,0,0,u,u,u);
      cache.ctx.clearRect(-1,-1,2,2);
      drawFracture(cache.ctx,b,view,pressure);
      cache.view=view;
      cache.still=b.compression===0&&!b.hands.length;
    }
    ctx.imageSmoothingQuality='medium';
    ctx.drawImage(cache.tile,-1,-1,2,2);
  }
  function drawFracture(ctx,b,view,pressure){
    ctx.lineJoin=ctx.lineCap='round';
    for(const m of b.marks){
      const f=m.frame;
      const a=turn(view,f[0],f[1],f[2]),t=turn(view,f[3],f[4],f[5]),n=turn(view,f[6],f[7],f[8]);
      if(n[2]<-.95)continue;
      const surface=(x,y,scale=1)=>{
        const r=Math.hypot(x,y),s=r?Math.sin(r)/r:1,k=Math.cos(r);
        return {x:scale*(k*n[0]+s*(x*a[0]-y*t[0])),y:-scale*(k*n[1]+s*(x*a[1]-y*t[1])),
          z:k*n[2]+s*(x*a[2]-y*t[2])};
      };
      fissures(ctx,m,surface,pressure);
      if(n[2]>.05){
        ctx.save();ctx.globalAlpha*=Math.min(1,(n[2]-.05)*4);
        for(let i=1;i<=m.depth;i++)crossSection(ctx,b,m,i,surface);
        ctx.restore();
      }
    }
  }
  // One reusable WebGL context for the real ribbon/film or bamboo mesh.
  // Cache just this layer while the hands work on the individual spheres.
  let stage,renderer,loaded;
  function wrapper(tray,m){
    if(!window.Mochi||!window.SugarToy)return false;
    if(!stage){
      stage=document.createElement('canvas');
      stage.width=stage.height=720;
      stage.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;});
      stage.addEventListener('webglcontextrestored',()=>{stage=loaded=null;});
      try{renderer=SugarToy.create(stage);}catch{renderer=null;}
    }
    if(!renderer)return false;
    if(loaded!==tray.item){
      const id=Mochi.flavors.indexOf(tray.item);
      if(id<0)return false;
      const parts=Mochi.shapes(id);
      // The large opaque filler behind the original bag would hide the
      // fruit from the reverse side. The real rear wall stays transparent.
      const trim=tray.stick?[parts[0],parts[1]]:parts.filter((p,i)=>i&&!p.body);
      if(!tray.stick){
        // Pull the loops against the knot so there is no gap from the side.
        for(const p of trim)if(p.z>.29)p.z-=.115;
        const knot=trim.find(p=>p.y===.799);
        if(knot)knot.rz=.29;
      }
      renderer.choose(id,trim);
      loaded=tray.item;
    }
    renderer.draw({view:m});
    const c=tray.cover??=document.createElement('canvas');
    if(c.width!==stage.width)c.width=c.height=stage.width;
    const ctx=c.getContext('2d');
    ctx.clearRect(0,0,c.width,c.height);
    ctx.drawImage(stage,0,0);
    return true;
  }
  // The convex silhouette of the superellipsoid is also the transparent
  // back wall. Keeping it separate leaves an empty socket after a pull.
  const sp=t=>Math.sign(t)*Math.abs(t)**.68;
  const bag=[];
  for(let i=-12;i<=12;i++){
    const a=i*tau/48,y=sp(Math.sin(a)),h=sp(Math.cos(a))*(1-.24*y);
    for(let j=0;j<40;j++){
      const u=j*tau/40;
      bag.push([.953*h*sp(Math.sin(u)),.826*y-.185,.587*h*sp(Math.cos(u))]);
    }
  }
  function outline(m,tray){
    const points=bag.map(([x,y,z])=>turn(m,x,y,z)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    if(tray.sealed){
      // Project the low edge of the wrapper itself. The number and sizes
      // of its contents can change as individual fillings are kneaded.
      let low=Infinity;
      for(const p of points)low=Math.min(low,p[1]);
      const foot=points.filter(p=>p[1]<low+.093);
      const left=foot[0][0],right=foot[foot.length-1][0];
      tray.pocket={floor:low+.24,mid:(left+right)*.5,half:(right-left)*.5};
    }
    const rim=new Path2D();
    for(let i=0;i<2;i++){
      const hull=[];
      for(const p of points){
        while(hull.length>1){
          const a=hull[hull.length-2],b=hull[hull.length-1];
          if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
          hull.pop();
        }
        hull.push(p);
      }
      for(const p of hull)rim.lineTo(p[0],-.24-p[1]);
      points.reverse();
    }
    rim.closePath();return rim;
  }
  function packaging(ctx,tray){
    const m=tray.view;
    if(tray.hasCover){
      ctx.drawImage(tray.cover,-1.34,-1.58,2.68,2.68);
      return;
    }
    // On devices without WebGL, project the skewer and tie separately.
    if(tray.stick){
      const [x,y]=tray.axis;
      ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-1.36*x,-.24+1.36*y);
      ctx.lineTo(x,-.24-y);ctx.lineWidth=.063;ctx.strokeStyle='#c07332';ctx.stroke();
      ctx.lineWidth=.031;ctx.strokeStyle='#ffdf94';ctx.stroke();
      return;
    }
    const bow=tray.item.rainbow?'#ff5187':tray.item.sound==='fruit'?'#77deff':'#ffac24';
    for(const k of [-1,1,0]){
      const [x,y]=turn(m,.211*k,.706,.255);
      const g=ctx.createRadialGradient(x-.045,-.29-y,0,x,-.24-y,.19);
      g.addColorStop(0,'#fffeed');g.addColorStop(.5,bow);g.addColorStop(1,tray.item.chip);
      ctx.beginPath();ctx.ellipse(x,-.24-y,k?.19:.127,.127,Math.atan2(-m[1],m[0]),0,tau);
      ctx.fillStyle=g;ctx.fill();
    }
  }
  // World y is height, z points out of the bag, towards the viewer. Keep
  // each gel in its own local coordinates while the centre travels in 3D.
  const depthSlope=.247, perspective=z=>1+z*.105;
  // Only a pearl under a finger needs a deformation lattice. A sample
  // transfers its motion to the eight surrounding nodes. Building it
  // again from the settled volume welds folds which now touch each other.
  class PearlFold {
    constructor(gel){
      this.gel=gel;this.nodes=[];this.pins=[];
      this.ids=new Uint16Array(gel.cloud.length*8);
      this.weights=new Float32Array(this.ids.length);
      this.spacing=.165;
      const m=gel.view,h=this.spacing,grid=new Map(),nodes=this.nodes;
      let i=0;
      for(const p of gel.cloud){
        const x=(m[0]*p.x+m[3]*p.y+m[6]*p.z)/h;
        const y=(m[1]*p.x+m[4]*p.y+m[7]*p.z)/h;
        const z=(m[2]*p.x+m[5]*p.y+m[8]*p.z)/h;
        for(let k=0;k<8;k++){
          const a=Math.floor(x)+(k&1),b=Math.floor(y)+((k>>1)&1),c=Math.floor(z)+(k>>2);
          const key=a+b*64+c*4096;
          let id=grid.get(key);
          if(id===undefined){
            id=nodes.length;grid.set(key,id);
            nodes.push({x:a*h,y:b*h,z:c*h,rx:a*h,ry:b*h,rz:c*h});
          }
          this.ids[i]=id;this.weights[i++]=(1-Math.abs(x-a))*(1-Math.abs(y-b))*(1-Math.abs(z-c));
        }
      }
      this.links=[];
      for(const [key,i] of grid)for(const offset of [1,64,4096]){
        const j=grid.get(key+offset);
        if(j!==undefined)this.links.push(i,j);
      }
    }
    pin(hand,light){
      const sample=hand.sample;
      if(!sample)return;
      const [x,y,z]=turn(this.gel.view,sample.x,sample.y,sample.z);
      const state=hand.fold={x,y,z,ox:hand.x,oy:hand.y,dx:0,dy:0,dz:0,lift:0,press:light?0:1,
        weights:new Float32Array(this.nodes.length)};
      // Keep the same patch in the fingers as it travels. Attenuate in
      // depth too, so grabbing the front doesn't pull the back through.
      for(let i=0;i<this.nodes.length;i++){
        const n=this.nodes[i];
        const d=(x-n.x)**2+(y-n.y)**2+(z-n.z)**2;
        state.weights[i]=Math.exp(-4.9*Math.max(0,d-.026));
      }
      this.pins.push(state);
    }
    drag(hand,dt){
      const a=hand.fold;
      if(!a)return false;
      // Ease tension along the pull, with the same reach in every direction.
      const px=a.x+hand.x-a.ox,py=a.y+hand.y-a.oy,reach=Math.hypot(px,py);
      const k=reach>1.18?(1.18+.32*Math.tanh((reach-1.18)/.32))/reach:1;
      const sx=px*k-a.x,sy=py*k-a.y;
      const d=Math.hypot(sx,sy),free=this.gel.ball.free;
      const lift=hand.haul?0:clamp((d-.055)*.47,0,.32);
      a.haul=hand.haul;
      a.touch=false;
      let top=-Infinity;
      if(d>.38&&!hand.haul){
        for(let i=0;i<this.nodes.length;i++){
          const n=this.nodes[i];
          if(a.weights[i]>.15)continue;
          const r=(n.rx-a.x-sx)**2+(n.ry-a.y-sy)**2;
          if(r<.055)top=Math.max(top,n.rz-.9*r);
        }
        a.touch=Number.isFinite(top);
      }
      // Lift the picked layer over the surface below the fingertip.
      // An angled camera sees some vertical motion from this depth change.
      const dz=clamp(Math.max(a.z+lift,top+.12)-a.z,-.4,.86)-.105*a.press;
      const gain=1-Math.exp(-dt*39);
      const moved=Math.abs(sx-a.dx)+Math.abs(sy-a.dy)+Math.abs(dz-a.dz);
      a.dx=sx;a.dy=sy;
      a.dz+=(dz-a.dz)*gain;
      a.lift=lift;
      if(free)a.dy+=a.dz*free.tilt*free.sz/free.sy;
      a.drop=a.touch?clamp(top-a.z-.012,-.65,.84):0;
      const active=a.press>.001||moved>.0003;
      a.press*=Math.exp(-dt*13);
      return active;
    }
    release(){
      this.time=0;
      this.elastic=!!window.Mix?.elastic;
      this.duration=this.elastic?1:.38;
      for(const p of this.pins){
        if(this.elastic){
          p.startX=p.dx;p.startY=p.dy;p.startZ=p.dz;p.startLift=p.lift;
          continue;
        }
        const hold=p.haul?.16:p.touch?.975:.81;
        p.endX=p.dx*hold;p.endY=p.dy*hold;
        p.endZ=p.touch?p.drop:p.haul?0:p.dz*.26;
      }
    }
    move(hands,dt){
      if(!hands.length){
        if(this.time===undefined)return false;
        this.time+=dt;
        const u=1-Math.exp(-dt*17);
        const recoil=this.elastic?Slime.recoil(this.time,this.gel.reduced):0;
        for(const p of this.pins){
          if(this.elastic){
            p.dx=p.startX*recoil;p.dy=p.startY*recoil;p.dz=p.startZ*recoil;p.lift=p.startLift*recoil;
            continue;
          }
          p.dx+=(p.endX-p.dx)*u;p.dy+=(p.endY-p.dy)*u;p.dz+=(p.endZ-p.dz)*u;
          p.lift*=1-u;
        }
      }else{
        let dirty=false;
        for(const h of hands)dirty=this.drag(h,dt)||dirty;
        if(!dirty)return false;
      }
      const v=this.nodes;
      for(let i=0;i<v.length;i++){
        const n=v[i];
        let x=0,y=0,z=0,w=0;
        for(const a of this.pins){
          const f=a.weights[i];
          x+=a.dx*f;y+=a.dy*f;
          z+=a.dz*f+1.25*a.lift*f*(1-f);
          w+=f;
        }
        const k=1/Math.max(1,w);
        n.x=n.rx+x*k;n.y=n.ry+y*k;n.z=n.rz+z*k;
        n.loose=1-.84*Math.min(1,w);
      }
      // Constrain long links to prevent the moving lip from tearing off.
      // Compression is allowed where the lifted patch folds onto the body.
      const limit=this.spacing*1.55;
      for(let pass=0;pass<4;pass++)for(let i=0;i<this.links.length;i+=2){
        const a=v[this.links[i]],b=v[this.links[i+1]];
        const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,d=x*x+y*y+z*z;
        if(d<=limit*limit)continue;
        const w=.9*(1-limit/Math.sqrt(d))/(a.loose+b.loose);
        const u=w*a.loose,k=w*b.loose;
        a.x+=x*u;a.y+=y*u;a.z+=z*u;
        b.x-=x*k;b.y-=y*k;b.z-=z*k;
      }
      const g=this.gel,m=g.view;
      let i=0;
      for(const p of g.cloud){
        let x=0,y=0,z=0;
        for(let j=0;j<8;j++){
          const n=v[this.ids[i]],w=this.weights[i++];
          x+=w*n.x;y+=w*n.y;z+=w*n.z;
        }
        // Limit material strain in 3D, independent of the drawing bounds.
        const d=x*x+y*y+z*z;
        if(d>1.5*1.5){
          const k=1.5/Math.sqrt(d);x*=k;y*=k;z*=k;
        }
        p.x=x*m[0]+y*m[1]+z*m[2];
        p.y=x*m[3]+y*m[4]+z*m[5];
        p.z=x*m[6]+y*m[7]+z*m[8];
      }
      this.changed=g.surfaceDirty=true;
      return true;
    }
  }
  // A small, reusable front/back depth buffer for the volume samples.
  // Resolve it at half the lighting grid resolution: even the larger
  // hawthorns only occupy about 80 CSS pixels on a phone.
  let raster;
  const PearlGel=window.Slime&&class extends Slime {
    constructor(ball,slow){
      super(document.createElement('canvas'),null,ball,null,.24,.8,slow);
      this.ball=ball;
      this.baseHalf=this.half;
      this.grid=Math.sqrt(this.field.length)/2;
      this.owner=new Uint16Array(this.grid**2);
    }
    make(){
      this.fold=null;
      super.make();
    }
    bindVolume(proj,m,center){
      super.bindVolume(proj,m,center);
      for(let i=0;i<this.cloud.length;i++)this.cloud[i].id=i+1;
    }
    turn(m){
      // The lattice already committed its deformation in model space.
      this.fold=null;this.moulded=false;
      super.turn(m);
    }
    grab(hand,light){
      if(!this.held&&this.fold)this.turn(this.view);
      this.fold??=new PearlFold(this);
      this.fold.pin(hand,light);
      this.held=true;
    }
    release(){
      if(this.fold?.changed)this.fold.release();
      else this.fold=null;
      this.held=false;
    }
    move(hands,dt){
      if(!this.fold)return false;
      const changed=this.fold.move(hands,dt);
      if(this.fold.time>=this.fold.duration)this.turn(this.view);
      return changed;
    }
    surface(){
      if(!this.cloud)return super.surface();
      const b=this.ball,f=b.free,m=this.view,q=this.grid,n=q*2;
      raster??=Array.from({length:7},()=>new Float32Array(q*q));
      const [front,back,dye,z,coverage,gx,gy]=raster;
      front.fill(-3);back.fill(3);this.owner.fill(0);
      const spread=f?.strain??0,tilt=f?.tilt??0;
      const sy=f?.sy??1,sz=f?.sz??1,screenY=f?.screenY??1;
      const dx=(f?.pushX??0)*spread,dz=(f?.pushZ??0)*spread;
      const count=3*this.cloud.length;
      if(!raster.xyz||raster.xyz.length<count)raster.xyz=new Float32Array(count);
      const xyz=raster.xyz;
      let extent=0;
      const seed=Math.sin(b.swirl+.2),phase=Math.cos(b.swirl+.2);
      for(let i=0;i<this.beads.length;i++){
        const c=this.beads[i],shiftX=c.x-c.ax,shiftY=c.y-c.ay;
        const face=c.space??={};
        face.z=-3;
        for(const p of c.samples){
          const x=m[0]*p.x+m[3]*p.y+m[6]*p.z+shiftX;
          const y=m[1]*p.x+m[4]*p.y+m[7]*p.z+shiftY;
          const d=m[2]*p.x+m[5]*p.y+m[8]*p.z;
          // The base reaches the wood first. A radial wave travels out
          // along both table axes, carrying the throw's lateral momentum.
          const foot=clamp(.5-.66*y,0,1),r=x*x+d*d;
          const ridges=x*(x*x-3*d*d)*phase+d*(3*x*x-d*d)*seed;
          const rim=1+spread*(.28*foot-.085+.18*ridges)*clamp(1.85-r,0,1);
          const px=x*rim+dx*(foot-.32),pz=(d*rim+dz*(foot-.32))*sz;
          const py=(y-spread*foot*.37*r)*sy;
          const screen=(py-tilt*pz)/screenY;
          const depth=pz+tilt*py-c.press*.17;
          if(depth>face.z){face.x=px;face.y=screen;face.z=depth;}
          const index=3*(p.id-1);
          xyz[index]=px;xyz[index+1]=screen;xyz[index+2]=depth;
          extent=Math.max(extent,Math.abs(px),Math.abs(screen));
        }
      }
      // Fit the projected splash to the tile. Leave room for the
      // cap of every sample and three filter cells along all four edges.
      // The picker and painter use this same half-width, so the material
      // keeps its screen size and the full idle resolution is preserved.
      const capRadius=.108;
      this.half=Math.max(this.baseHalf,(extent+capRadius)*q/(q-6));
      const s=q/(2*this.half),radius=capRadius*s,r2=radius*radius;
      for(let i=0;i<count;i+=3){
        const u=q*.5+xyz[i]*s,v=q*.5-xyz[i+1]*s,depth=xyz[i+2];
        const p=this.cloud[i/3];
        const x0=Math.ceil(u-radius),x1=Math.floor(u+radius);
        const y0=Math.ceil(v-radius),y1=Math.floor(v+radius);
        for(let j=y0;j<=y1;j++){
          const span=r2-(j-v)*(j-v);
          for(let a=x0,k=j*q+x0;a<=x1;a++,k++){
            const dist=span-(a-u)*(a-u);
            if(dist<=0)continue;
            const cap=dist*capRadius/r2;
            if(depth+cap>front[k]){
              front[k]=depth+cap;dye[k]=p.ink;this.owner[k]=p.id;
            }
            if(depth-cap<back[k])back[k]=depth-cap;
          }
        }
      }
      // Only the nearest sample contributes pigment. The distance to the
      // back surface controls transmission through the stretched edge.
      const ink=this.ink,field=this.field,nx=this.normalX,ny=this.normalY;
      field.fill(0);z.fill(0);coverage.fill(0);
      for(let j=1;j<q-1;j++)for(let i=1,k=j*q+i;i<q-1;i++,k++){
        let visible=0,height=0,pig=0,thick=0;
        for(let row=k-q;row<=k+q;row+=q)for(let a=row-1;a<=row+1;a++){
          if(front[a]<-2)continue;
          const w=(row===k?2:1)*(a===row?2:1);
          visible+=w;height+=w*front[a];pig+=w*dye[a];thick+=w*(front[a]-back[a]);
        }
        if(visible){
          z[k]=height/visible;
          coverage[k]=visible/16;
          this.broad[k]=pig/visible;
          this.height[k]=Math.min(1,.27+thick/visible)*coverage[k]**3;
        }else this.height[k]=this.broad[k]=0;
      }
      // Gradients are in world units. A flattened edge steepens while the
      // upward facing pool picks up the wide overhead reflection.
      const ax=s*.42/(f?.sx??1),ay=s*.42/screenY;
      for(let j=2;j<q-2;j++)for(let i=2,k=j*q+i;i<q-2;i++,k++){
        gx[k]=(z[k-1]-z[k+1])*ax;
        gy[k]=(z[k-q]-z[k+q])*ay;
      }
      // Tent reconstruction into Slime's full-resolution lighting grid.
      const up=(src,dst)=>{
        for(let j=2;j<q-2;j++)for(let i=2,k=j*q+i,l=2*(j*n+i);i<q-2;i++,k++,l+=2){
          const a=src[k],b=src[k+1],c=src[k+q],d=src[k+q+1];
          dst[l]=a;dst[l+1]=.5*(a+b);
          dst[l+n]=.5*(a+c);dst[l+n+1]=.25*(a+b+c+d);
        }
      };
      up(this.height,field);up(this.broad,ink);up(gx,nx);up(gy,ny);
    }
    point(x,y,near=0){
      const q=this.grid,s=q/(2*this.half);
      const u=Math.round(q*.5+s*x),v=Math.round(q*.5-s*y);
      let id=u>=0&&u<q&&v>=0&&v<q?this.owner[v*q+u]:0;
      if(!id&&near){
        let best=(near*s)**2;
        for(let k=0;k<this.owner.length;k++){
          if(!this.owner[k])continue;
          const d=(k%q-u)**2+(Math.floor(k/q)-v)**2;
          if(d<best){best=d;id=this.owner[k];}
        }
      }
      return this.cloud[id-1];
    }
    hit(x,y){return this.cloud?!!this.point(x,y):super.hit(x,y);}
  };
  function project(b){
    const f=b.free;
    f.scale=perspective(f.z);
    b.x=f.x*f.scale;b.y=f.y-f.slope*f.z;
  }
  function detach(b,z,slope=depthSlope){
    if(!b.free)b.free={
      x:b.x/perspective(z),y:b.y+slope*z,z,scale:perspective(z),slope,
      vx:0,vy:0,vz:0,roll:0,kick:false,r:b.r*.84,width:b.r*.84,length:b.r*.84,
      spread:0,peak:0,age:Infinity,preload:0,plastic:0,strain:0,tilt:0,
      sx:1,sy:1,sz:1,screenY:1,pushX:0,pushZ:0
    };
    return b.free;
  }
  // Momentum compresses the vertical radius. Expand the two horizontal
  // radii in proportion to conserve volume. Contacts, grip and shadow all
  // share this shape until the thick filling has recovered.
  function settle(b,floor,h){
    const f=b.free;
    f.tilt=Math.min(depthSlope,f.tilt+h*1.7);
    if(f.peak){
      const t=f.age+=h;
      if(t<.13){
        f.spread=f.peak-(f.peak-f.preload)*(1-t/.13)**2;
      }else{
        const u=clamp((t-.20-.16*f.peak)/(1.24+.58*f.peak),0,1);
        f.spread=f.peak*(1-u*u*(3-2*u));
        if(u===1)f.peak=0;
      }
    }else if(f.spread){
      f.spread*=Math.exp(-h*10);
      if(f.spread<.001)f.spread=0;
    }
    f.strain=f.plastic+(1-f.plastic)*f.spread;
    const rest=b.r*.84,k=1-.645*f.strain;
    if(f.y<=floor+f.r+.008&&f.vy<=0)f.y+=rest*k-f.r;
    const bias=1+f.strain*.19*(Math.abs(f.pushX)-Math.abs(f.pushZ));
    f.sx=bias/Math.sqrt(k);f.sy=k;f.sz=1/(bias*Math.sqrt(k));
    f.screenY=Math.hypot(k,f.tilt*f.sz);
    f.r=rest*k;f.width=rest*f.sx;f.length=rest*f.sz;
  }
  // The projection radii change continuously. Rebuild the depth samples
  // only when a finger moves or the lighting changes appreciably.
  function pool(b,changed){
    const f=b.free,g=b.gel;
    if(!f||!g.beads)return false;
    const difference=Math.abs(f.strain-(f.shown??0))+Math.abs(f.tilt-(f.angle??0));
    if(!changed&&(difference===0||difference<.07&&(f.spread||f.tilt<depthSlope)))return false;
    f.shown=f.strain;f.angle=f.tilt;g.surfaceDirty=true;
    return true;
  }
  function groundShade(ctx,b,floor){
    const f=b.free,r=f.width*f.scale,h=Math.max(0,f.y-floor-f.r);
    ctx.save();
    ctx.translate(b.x+.067*h,-floor+f.slope*f.z);
    ctx.scale((1.27+r*.3+.36*h+.15*Math.max(0,b.compression))*r,(Math.max(.37,f.slope*.89)+.23*h)*f.length*f.scale);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#562239ab');shade.addColorStop(.5,'#61273859');shade.addColorStop(1,'#70402500');
    ctx.globalAlpha=.85/(1+4.5*h);
    circle(ctx,0,0,1,shade);ctx.restore();
  }
  function local(b,p){
    const f=b.free,unit=b.r*(f?.scale??1);
    return [(p.x-b.x)/(unit*(f?.sx??1)),(p.y-b.y)/(unit*(f?.screenY??1))];
  }
  // Short substeps keep even a fast downward flick from crossing another
  // soft ball between frames. A held ball is driven by the finger.
  function separate(a,b,mount){
    const p=a.free,q=b.free,dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
    // The solid keycaps and kernels are wider than the soft core.
    const key=mount?.keys&&!a.gel&&!b.gel,size=mount?1.16:1;
    const w=(p.width+q.width)*size,h=p.r+q.r,l=(p.length+q.length)*(key?1.27:size);
    const d2=dx*dx+dy*dy+dz*dz;
    if(d2>=Math.max(w*w,l*l)*(key?1.42:1))return;
    const xx=dx*dx/(w*w),zz=dz*dz/(l*l);
    const overlap=(key?Math.sqrt(xx*xx+zz*zz):xx+zz)+dy*dy/(h*h);
    if(overlap>=1)return;
    const dist=Math.sqrt(d2),inv=dist>1e-6?1/dist:0;
    const r=inv?dist/Math.sqrt(overlap):w;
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
  // Coulomb friction opposes travel, not distance from the board centre.
  // Remove the final sub-pixel velocity so later taps cannot restart a slide.
  function slide(f,axis,h,keys){
    const speed=Math.hypot(f.vx,f[axis]);
    if(!speed)return;
    const next=speed-h*(keys?8.9:5.95);
    const factor=next>.052?next/speed:0;
    f.vx*=factor;f[axis]*=factor;
  }
  class PearlTray{
    static worktop(halfScreen){
      const slope=.76,halfDepth=.565,depth=halfDepth/slope;
      const front=Math.min(2.34,halfScreen-.01);
      return {halfWidth:front/perspective(depth),halfDepth,depth,slope,front,scale:perspective};
    }
    constructor(item,canvas,art,slow,mount=null){
      this.ctx=canvas.getContext('2d');
      this.mount=mount;
      this.sealed=!!item.sealed;
      this.art=art;this.slow=slow;this.item=item;this.stick=item.pearls?.length===4;
      this.balls=(mount?.parts??item.pearls).map((p,index)=>({...p,index,home:p,free:null,swirl:index*2.4,depth:0,mark:null,marks:[],gel:null,
        prints:mount?[]:decorations(item,index),socketZ:this.stick||mount?p.z:rowsZ[index]??p.z,
        compression:0,velocity:0,hands:[],next:0}));
      this.total=this.balls.length;
      this.order=[...this.balls];
      this.pending=new Set();
      this.setView(identity);
      this.done=0;this.remaining=100;
      this.counts=[0,0,0];
      this.loose=[];this.awake=0;this.nextSound=0;this.empty=0;
      this.setTable(-.78,1.03);
      this.dirty=true;
    }
    setView(matrix){
      this.modelView=matrix;
      for(const b of this.loose??[])if(b.joined&&!b.hands.length){
        b.gel.turn(matrix);b.gel.draw();
      }
      if(this.mount){
        // Turning the parent cannot move a detached piece on the table.
        this.mount.orient(matrix,this.balls);this.view=identity;this.dirty=true;
        return;
      }
      if(this.view&&this.view.every((v,i)=>v===matrix[i]))return;
      const m=this.view=Array.from(matrix);
      for(const b of this.order)if(!b.free){
        place(b,m);
        if(b.filling?.cloud)this.pending.add(b);
      }
      this.order.sort((a,b)=>a.z-b.z);
      if(this.stick)this.axis=turn(m,Math.sin(.762),Math.cos(.762),0);
      else this.neck=turn(m,0,.7,.255);
      this.rotate=true;this.dirty=true;
    }
    refresh(b){
      if(!this.pending.delete(b)||b.free)return;
      b.filling.turn(this.view);
      b.filling.draw();
      this.dirty=true;
    }
    setTable(floor,limit,onImpact,reach={side:limit,top:1.44},desk=null){
      if(this.mount){
        desk??=PearlTray.worktop(limit);
        if(this.desk)for(const b of this.loose){
          const f=b.free;
          f.y+=floor-this.floor;
          project(b);
        }
      }
      this.desk=desk;
      this.floor=floor;this.limit=limit;this.onImpact=onImpact;
      this.reach=reach;
      if(this.loose.length)this.awake=Math.max(1,this.awake);
    }
    slam(){
      if(this.sealed||this.mount?.overhead)return;
      for(const b of this.balls){
        if(!b.gel||b.hands.length)continue;
        this.refresh(b);
        if(!b.free)this.loose.push(b);
        const f=detach(b,.08*Math.sin(3.6*b.index));
        const target=.91+.17*Math.sin(b.index*1.71);
        f.vy=Math.sqrt(Math.max(.36,36*(target-f.y)));
        f.vx=Math.cos(3.53*b.index)*1.19-f.x*.44;
        f.vz=1.51*Math.sin(2.31*b.index+.3)-f.z*2;
        f.kick=true;b.velocity=-5;
        f.peak=0;f.age=Infinity;
      }
      this.awake=3;this.dirty=true;
    }
    // A drag through the opposite side is a fold, even if it travels
    // farther than one radius. Pull outside the outline to lift a ball.
    guide(b,dt){
      if(this.sealed||b.hands.length!==1)return;
      const p=b.hands[0];
      const dx=p.x-p.sx,dy=p.y-p.sy;
      if(!p.haul){
        const r=b.r*(b.free?.scale??1);
        const d=Math.hypot(dx,dy)/r;
        const beyond=Math.hypot(p.ox+dx/r,p.oy+dy/r);
        const quick=(p.y-(p.prevY??p.sy))/dt>2.7;
        if(beyond<1.19||d<(dy>.6*r&&quick?.9:1.39))return;
        p.carry=0;
      }
      if(!b.free)this.loose.push(b);
      const f=detach(b,.18+.045*Math.sin(2.71*b.index));
      p.haul=true;p.carry+=dt;this.awake=2.4;
      // Keep the last fast downward motion even when the finger reaches
      // the tabletop before release and the centre is already clamped.
      p.down=Math.max((p.down??0)*Math.exp(-dt*16),clamp(((p.prevY??p.sy)-p.y)/dt,0,10));
      if(dy>.65*b.r){f.peak=0;f.age=Infinity;}
      if(this.mount){
        this.mount.carry(b,performance.now(),dt,this);
        return;
      }
      const side=this.reach.side/f.scale-.65*f.width;
      const x=clamp((p.bx+.91*dx)/f.scale,-side,side);
      const y=clamp(p.by+.91*dy,this.floor+f.r-depthSlope*f.z,this.reach.top-.65*f.r)+depthSlope*f.z;
      const gain=1-Math.exp(-dt*42);
      const ax=(x-f.x)*gain,ay=(y-f.y)*gain,t=1-Math.exp(-dt*26);
      // Finger velocity, including the last sample of a fast drag between
      // two RAF ticks, supplies release momentum instead of a fixed bounce.
      f.vx+=(clamp(ax/dt,-5,5)-f.vx)*t;
      f.vy+=(clamp(ay/dt,-9,6)-f.vy)*t;
      f.x+=ax;f.y+=ay;f.vz=0;
      project(b);
    }
    slideOverhead(h){
      const loose=this.loose;
      for(let i=0;i<loose.length;i++){
        const b=loose[i],f=b.free;
        if(b.hands.length)continue;
        slide(f,'vy',h,this.mount.keys);
        f.x+=f.vx*h;f.y+=f.vy*h;
        for(let j=0;j<i;j++){
          const a=loose[j],p=a.free;
          if(a.hands.length)continue;
          const dx=f.x-p.x,dy=f.y-p.y,d=Math.hypot(dx,dy);
          const overlap=.987*(b.r+a.r)-d;
          if(overlap<=0)continue;
          const x=d?dx/d:1,y=d?dy/d:0;
          const dv=Math.max(0,(p.vx-f.vx)*x+(p.vy-f.vy)*y)*.55;
          p.x-=x*overlap*.5;p.y-=y*overlap*.5;
          f.x+=x*overlap*.5;f.y+=y*overlap*.5;
          p.vx-=dv*x;p.vy-=dv*y;f.vx+=dv*x;f.vy+=dv*y;
        }
      }
      for(const b of loose){
        const f=b.free,side=1.03-b.r,depth=.96-b.r;
        if(Math.abs(f.x)>side)f.vx=0;
        if(Math.abs(f.y-.24)>depth)f.vy=0;
        b.x=f.x=clamp(f.x,-side,side);
        b.y=f.y=clamp(f.y,.24-depth,.24+depth);
      }
    }
    fly(dt,now){
      if(!this.loose.length||this.awake<=0)return false;
      const loose=this.loose;
      this.awake-=dt;
      const steps=Math.ceil(dt*120),h=dt/steps;
      let impact=0,at=0;
      for(let k=0;k<steps;k++){
        if(this.mount?.overhead){this.slideOverhead(h);continue;}
        for(const b of loose){
          settle(b,this.floor,h);
          if(b.hands.length)continue;
          const f=b.free;
          f.vy-=18*h;
          if(f.kick&&f.vy<=0){f.vy=-6.4;f.kick=false;}
          const rolling=f.y<=this.floor+f.r+.008;
          if(rolling&&this.desk)slide(f,'vz',h,this.mount.keys);
          else{
            const friction=Math.exp(-h*(rolling?6.5:.49));
            f.vx*=friction;f.vz*=friction;
          }
          f.x+=h*f.vx;f.y+=h*f.vy;f.z+=h*f.vz;
          f.roll+=h*f.vx*(rolling?1:.34)/f.r;
        }
        for(let i=0;i<loose.length;i++)for(let j=0;j<i;j++){
          // Carry over the other pieces without sweeping them into a pile.
          if(this.desk&&(loose[i].hands.length||loose[j].hands.length))continue;
          if(loose[i].gel&&loose[j].gel&&(loose[i].hands[0]?.haul||loose[j].hands[0]?.haul))continue;
          separate(loose[i],loose[j],this.mount);
        }
        for(const b of loose){
          if(b.hands.length)continue;
          const f=b.free;
          const side=this.desk?this.limit-f.width*1.12-.015:this.limit/perspective(f.z)-f.width-.025;
          if(Math.abs(f.x)>side){
            // A release beyond the board should glide back during the fall.
            const over=clamp(f.x,-side,side)-f.x;
            f.x+=Math.abs(over)<.012?over:over*(1-Math.exp(-12*h));
            if(f.x*f.vx>0)f.vx*=this.desk?-.17:-.54;
          }
          // The new rectangular desktop has the same usable depth at the
          // sides. Bags and skewers still rest on the round board.
          const reach=this.desk?this.desk.depth-f.length*.65:Math.max(.06,(this.stick?.44:.475)-f.length*.84)*
            Math.sqrt(Math.max(.28,1-(f.x/this.limit)**2));
          if(Math.abs(f.z)>reach){f.z=clamp(f.z,-reach,reach);if(f.z*f.vz>0)f.vz*=this.desk?-.14:-.43;}
          const top=this.reach.top-.65*f.r+f.slope*f.z;
          if(f.y>top){f.y=top;f.vy=Math.min(0,-f.vy*.32);}
          if(f.y<=this.floor+f.r){
            f.y=this.floor+f.r;
            if(f.vy<-.88){
              const v=-f.vy;
              if(v>impact){impact=v;at=f.x;}
                if(!b.gel){
                  // Intact wax keeps its shape when it hits the board.
                  f.vy=v*(this.mount?.keys?.12:.22);f.vx*=.76;f.vz*=.76;
                  continue;
                }
                if(f.age>.17){
                f.age=0;f.preload=f.spread;
                f.peak=Math.max(f.spread,Math.min(1,v/6.5)*(this.slow?.73:1));
                // A harder slap permanently displaces more of the filling.
                // Only the elastic part of this strain will spring back.
                if(!window.Mix?.elastic)f.plastic=Math.min(.24,f.plastic+.14*f.peak*f.peak);
                f.pushX=clamp(.165*f.vx,-.52,.52);
                f.pushZ=clamp(.23*f.vz+.054*Math.sin(b.swirl),-.42,.42);
                this.awake=Math.max(this.awake,2.45);
              }
              f.vy=0;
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
    resize(size,sx=1,sy=1){
      const canvas=this.ctx.canvas;
      // Cover the viewport at the original scale, with a bounded pixel
      // budget for landscape phones and high-DPI desktop screens.
      size=Math.min(size,Math.sqrt(3200000/(sx*sy)));
      const w=Math.round(size*sx),h=Math.round(size*sy);
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      this.unit=size/2.68;
      if(this.mount)this.mount.dirty=true;
      for(const b of this.balls)if(b.filling)this.sizeGel(b);
      this.dirty=true;
    }
    sizeGel(b){
      const g=b.filling??b.gel,h=g.half;
      g.resize(h,h,Math.min(b.joined?448:256,2*h*b.r*this.unit),1,null,104);
    }
    canCombine(){
      return !(this.sealed&&this.remaining)&&this.order.filter(b=>b.gel).length>1;
    }
    joinAt(b,p){
      // Incidental collisions and small pinches shouldn't swallow a neighbour.
      if(!p.haul&&Math.hypot(p.x-p.sx,p.y-p.sy)<b.r*.72)return;
      let closest,score=1;
      for(const q of this.order){
        if(q===b||!q.gel||q.hands.length)continue;
        const radius=q.r*(q.free?.scale??1);
        const d=Math.min(Math.hypot(q.x-p.x,q.y-p.y)/(radius+.46*b.r),
          Math.hypot(q.x-b.x,q.y-b.y)/(.82*(radius+b.r)));
        if(d<score){closest=q;score=d;}
      }
      if(closest)this.combine([closest,b]);
    }
    combine(parts=this.order.filter(b=>b.gel)){
      if(this.sealed&&(this.remaining||parts.length!==this.order.length))return false;
      if(parts.length<2||parts.some(b=>b.hands.length||!b.gel))return false;
      const [b,...consumed]=parts,g=b.gel,overhead=this.mount?.overhead;
      const other=consumed[0],angle=Math.atan2(other.y-b.y,other.x-b.x);
      const gather=!this.slow&&parts.some(q=>Math.hypot(q.x-b.x,q.y-b.y)>1.3*(q.r+b.r));
      const approach=gather?parts.map(q=>{
        let image=q.gel.canvas;
        if(q===b){
          // The surviving gel reuses its texture for the continuous surface.
          const copy=document.createElement('canvas');
          copy.width=copy.height=image.width;copy.getContext('2d').drawImage(image,0,0);
          image=copy;
        }
        const r=q.r*q.gel.half*(q.free?.scale??1);
        return {image,x:q.x,y:q.y,rx:r*(q.free?.sx??1),ry:r*(q.free?.screenY??1)};
      }):null;
      // Use physical volume across merges, including pieces temporarily
      // magnified for overhead play. The wax-layer counters stay per socket.
      const masses=parts.map(q=>q.volume??q.home.r**3);
      const total=masses.reduce((a,c)=>a+c,0);
      const sum=f=>parts.reduce((n,q,i)=>n+masses[i]*f(q),0)/total;
      const mix=key=>[0,1,2].map(i=>sum(q=>q.gel[key][i]));
      const rgb=mix('milk'),ink=mix('jam'),shade=mix('deep');
      // Keep separate streaks of the original sweets, including the hues
      // from previous folds. Joining two pieces doesn't add five new dyes.
      if(this.item.rainbow){
        const hues={'#ff9ca8':0,'#ffbf78':.17,'#ffe972':.33,'#8ff4bd':.5,
          '#82e2ff':.67,'#cfabff':.89,'#ffa5e2':1};
        b.dyes=parts.flatMap(q=>q.dyes??[hues[q.core]??.55]);
      }
      const radius=Math.min(.71,Math.cbrt(total));
      const size=overhead?Math.min(.64,Math.cbrt(parts.reduce((n,q)=>n+q.r**3,0))):radius;
      const x=sum(q=>q.x),y=sum(q=>q.y);
      const z=overhead?0:sum(q=>q.free?.z??.14);
      if(overhead){
        const rest=b.restPose;
        rest.r=radius;rest.free.r=rest.free.width=rest.free.length=.84*radius;
        rest.free.y=this.floor+rest.free.r;
        rest.free.vx=rest.free.vy=rest.free.vz=0;
      }
      b.volume=total;b.joined=parts.reduce((n,q)=>n+(q.joined??1),0);
      for(const q of parts)this.pending.delete(q);
      for(const q of consumed){
        q.merged=true;q.mergedInto=b;q.gel=q.filling=q.free=q.restPose=q.fusion=null;
      }
      this.order=this.order.filter(q=>!q.merged);
      this.loose=this.loose.filter(q=>!q.merged&&q!==b);
      b.r=size;b.x=x;b.y=y;b.free=null;b.compression=b.velocity=0;
      if(this.sealed){
        // Keep the whole filling in the pouch's own frame. Even the fully
        // kneaded mass must turn with the bag and never enter free flight.
        b.home={...b.home,x:0,y:-.77+size,r:size};b.socketZ=0;
        place(b,this.view);
      }else{
        this.loose.push(b);
        const f=detach(b,z,this.desk?.slope??depthSlope);
        if(!overhead)f.y=Math.max(this.floor+f.r,f.y);
        project(b);
      }
      // A single connected material lattice replaces the individual gels.
      // Its narrow waist fills out from both sides along the actual join axis.
      g.rainbow=!!this.item.rainbow;
      g.milk=rgb;g.jam=ink;g.deep=shade;
      this.remix(b);
      if(!this.slow){
        const c=Math.cos(angle),s=Math.sin(angle),m=g.view;
        const axis=[c*m[0]+s*m[1],c*m[3]+s*m[4],c*m[6]+s*m[7]];
        const samples=new Float32Array(g.cloud.length*6);
        let i=0;
        for(const p of g.cloud){
          const t=p.x*axis[0]+p.y*axis[1]+p.z*axis[2];
          const neck=.08+.32*Math.exp(-40*t*t),u=.32*Math.tanh(3*t)+neck*t;
          for(const [j,v] of [p.x,p.y,p.z].entries()){
            samples[i++]=v;samples[i++]=u*axis[j]-neck*v;
          }
        }
        b.fusion={samples,approach,time:0};this.softenJoin(b,0);
      }
      this.sizeGel(b);
      this.awake=2.5;this.dirty=true;
      this.onCombine?.(b,consumed);
      return b;
    }
    remix(b){
      const g=b.gel;
      g.make();
      if(b.dyes)for(const p of g.beads){
        const i=clamp(.5+.44*p.x-.48*p.y+.095*Math.sin(p.x*7+p.y*3),0,.9999);
        p.ink=clamp(b.dyes[Math.floor(i*b.dyes.length)]+.09*(p.ink-.5),0,1);
      }
      g.bindVolume(null,b.joined?this.modelView:identity,0);
    }
    softenJoin(b,dt){
      const state=b.fusion;
      state.time+=dt;
      const t=clamp((state.time-(state.approach?.26:0))/.5,0,1);
      const stretch=Math.cos(t*5.7)*(1-t)**2;
      const a=state.samples;
      let i=0;
      for(const p of b.gel.cloud){
        p.x=a[i]+a[i+1]*stretch;p.y=a[i+2]+a[i+3]*stretch;p.z=a[i+4]+a[i+5]*stretch;
        i+=6;
      }
      if(t===1)b.fusion=null;
      b.gel.surfaceDirty=true;
      return true;
    }
    spread(enabled){
      // Keep the resting poses in the original scene. Only the view and
      // touch positions change; all cracks and fillings remain live.
      const n=this.loose.length;
      const cols=Math.min(n,Math.ceil(Math.sqrt(n*1.06)));
      const rows=Math.ceil(n/cols),pitch=Math.min(.73,1.94/cols,1.81/rows);
      this.mount.overhead=enabled;
      this.loose.forEach((b,i)=>{
        if(enabled){
          const row=Math.floor(i/cols),width=Math.min(cols,n-row*cols);
          b.restPose={x:b.x,y:b.y,r:b.r,free:b.free};
          b.x=pitch*(i%cols-(width-1)/2);
          b.y=.24-pitch*(row-(rows-1)/2);
          b.r=Math.min(.64,pitch*.397*Math.cbrt(b.joined??1));b.free=null;detach(b,0);
        }else{
          Object.assign(b,b.restPose);b.restPose=null;
        }
        if(b.filling){
          this.sizeGel(b);b.filling.surfaceDirty=true;b.filling.draw();
        }
      });
      this.mount.dirty=true;this.dirty=true;this.awake=2;
    }
    round(){
      if(this.mount||this.loose.some(b=>b.joined)){
        for(const b of this.loose)if(b.gel){
          const old=b.free;
          b.fusion=null;b.free=null;this.remix(b);this.sizeGel(b);
          detach(b,old.z,old.slope);
        }
        this.awake=2;this.dirty=true;return;
      }
      this.loose=[];this.awake=0;this.empty=0;
      this.pending.clear();
      for(const b of this.balls)if(b.gel){
        place(b,this.view);b.free=b.fusion=null;b.velocity=b.compression=0;
        b.hands=[];b.gel.make();b.gel.bindVolume?.(null,this.view,0);this.sizeGel(b);
      }
      this.order.sort((a,b)=>a.z-b.z);
      this.dirty=true;
    }
    pick(pt){
      if(this.mount)return this.mount.pick(pt,this.balls);
      let nearest,score=Infinity;
      for(const b of this.order){
        const [x,y]=local(b,pt),d=x*x+y*y;
        const inside=b.gel?b.gel.hit(x,y):d<=1;
        if(!inside&&(d>1.16**2||b.gel?.point&&!b.gel.point(x,y,.16)))continue;
        // Match the painter's order. When the skewer faces the player
        // several sockets project to almost exactly the same screen point.
        const layer=b.gel&&b.hands.length?3:b.free?(d<.72?2:-1.4)+b.free.z:d>1?-1.8:b.z;
        const cost=inside?-layer+.001*d:4+d;
        if(cost<score){nearest=b;score=cost;}
      }
      return nearest;
    }
    grip(p,light){
      const b=p.ball;
      b.fusion=null;
      p.soft=true;
      const [x,y]=local(b,p);
      const c=b.gel.point?.(x,y,Infinity);
      const [u,v]=c?turn(b.gel.view,c.x,c.y,c.z):[x,y];
      p.gx=clamp(u,-1.5,1.5);p.gy=clamp(v,-1.5,1.5);
      p.ox=x;p.oy=y;p.down=0;
      p.grip={x:p.gx,y:p.gy,sample:c};
      b.gel.grab(p.grip,light);
      p.sx=p.x;p.sy=p.y;p.bx=b.x;p.by=b.y;p.haul=false;
      if(this.mount){
        p.lastX=p.x;p.lastY=p.y;p.speedX=p.speedY=0;
        p.motionTime=performance.now();p.pulled=false;p.startZ=b.free.z;
      }
      if(b.free){
        b.free.vx=b.free.vy=b.free.vz=0;b.free.kick=false;
        this.awake=2.4;
      }
    }
    start(p,now){
      while(p.ball.merged)p.ball=p.ball.mergedInto;
      const b=p.ball;
      this.refresh(b);
      b.hands.push(p);
      if(b.gel){
        this.grip(p,false);
        CrispAudio.squish(.44,b.x);
      }else if(this.mount){
        const attached=!b.free;
        if(attached){
          this.loose.push(b);
          detach(b,.37+.095*Math.sin(b.swirl),this.desk.slope);
          this.mount.take(b);
        }
        if(b.hands.length===1){
          b.primed=true;b.waitUntil=now+(attached?154:135);b.charge=0;
          b.free.vx=b.free.vy=b.free.vz=0;
        }
        p.fresh=attached;p.sx=p.lastX=p.x;p.sy=p.lastY=p.y;
        p.motionTime=now;p.speedX=p.speedY=0;p.startZ=b.free.z;
        p.bx=b.x;p.by=b.y;this.awake=2;
      }else this.mark(b,p,now);
      b.velocity=3;
      this.dirty=true;
    }
    mark(b,p,now){
        if(b.hands[0]===p){
          const dx=(p.x-b.x)/b.r,dy=(b.y-p.y)/b.r;
          const scale=Math.min(1,.49/Math.max(.001,Math.hypot(dx,dy)));
          b.dx=dx*scale;b.dy=dy*scale;
          b.mark=b.marks.find(mark=>{
            const n=mark.frame,[x,y,z]=turn(this.view,n[6],n[7],n[8]);
            return z>.35&&Math.hypot(x-b.dx,y+b.dy)<.58;
          });
          if(!b.mark){
            b.mark=fractures(this.view,b.dx,b.dy);
            b.marks.push(b.mark);
          }
          b.start=now;b.next=0;b.charge=0;
        }
        CrispAudio.fissure(1,b.x);
    }
    end(p,cancel){
      const b=p.ball;
      if(this.mount&&!b.gel&&!cancel&&b.hands.length===1){
        this.mount.carry(b,performance.now(),1/60,this,true);
        if(p.fresh&&!p.pulled){
          const f=b.free;
          f.vx=Math.sin(b.index*2.37+1.6)*1.08;
          f.vz=Math.cos(b.index*1.83)*.61;f.vy=this.slow?.29:1.52;
        }
      }
      if(b.gel&&!cancel){
        if(p.x!==p.prevX||p.y!==p.prevY)this.guide(b,1/60);
        if(this.mount&&p.haul&&b.hands.length===1)this.mount.carry(b,performance.now(),1/60,this,true);
        this.moveGrip(p);
        if(b.gel.move(b.hands.map(t=>t.grip),.006)){pool(b,true);b.gel.draw();}
        if(Math.hypot(p.x-p.sx,p.y-p.sy)>.06)CrispAudio.squish(.41,b.x,true);
      }
      b.hands.splice(b.hands.indexOf(p),1);
      if(!b.hands.length){
        b.gel?.release();b.velocity=-1.8;
        if(!cancel&&b.gel&&!this.sealed)this.joinAt(b,p);
        if(b.free){
          if(cancel)b.free.vx=b.free.vy=b.free.vz=0;
          else if(p.haul&&p.down>1.7&&!this.mount?.overhead)b.free.vy=Math.min(b.free.vy,-1.22*p.down);
          this.awake=2.4;
        }
      }else if(b.gel&&b.hands.length===1&&b.gel.fold){
        b.gel.turn(b.gel.view);
        this.grip(b.hands[0],true);
      }else if(b.free&&b.gel){
        const hand=b.hands[0];
        hand.sx=hand.x;hand.sy=hand.y;hand.bx=b.x;hand.by=b.y;
        hand.gx=hand.grip.x;hand.gy=hand.grip.y;
        [hand.ox,hand.oy]=local(b,hand);
      }
      this.dirty=true;
    }
    moveGrip(p){
      const b=p.ball,r=b.r*(b.free?.scale??1);
      p.prevX=p.x;p.prevY=p.y;
      const [x,y]=local(b,p);
      const blend=p.haul?1-Math.exp(-p.carry*15):0;
      p.grip.haul=p.haul;
      p.grip.x=p.gx+(1-blend)*(x-p.ox)+blend*clamp(.13*(p.x-p.sx)/r,-.36,.36);
      p.grip.y=p.gy+(1-blend)*(y-p.oy)+blend*clamp(.13*(p.y-p.sy)/r,-.36,.36);
      if(this.sealed){
        // A closed pouch allows a local pinch, never a pull out of the bag.
        const dx=p.grip.x-p.gx,dy=p.grip.y-p.gy;
        const gain=Math.min(1,(b.joined?.81:.42)/Math.max(.01,Math.hypot(dx,dy)));
        p.grip.x=p.gx+dx*gain;p.grip.y=p.gy+dy*gain;
      }
      return p.grip;
    }
    peel(b,now,onPeel){
      if(this.mount&&b.hands[0].pulled)return;
      if(this.mount&&b.primed){
        if(now<b.waitUntil)return;
        b.primed=false;
        this.mark(b,b.hands[0],now);
      }
      const elapsed=now-b.start;
      const finger=b.hands[0];
      const x=(finger.x-b.x)/b.r,y=(b.y-finger.y)/b.r;
      const reach=Math.min(1,.52/Math.max(.001,Math.hypot(x,y)));
      b.dx+=.34*(x*reach-b.dx);b.dy+=.34*(y*reach-b.dy);
      const pressure=Math.max(0,...b.hands.map(p=>p.pressure-p.beginForce));
      b.charge=Math.max(b.charge,Math.min(1,elapsed/335+pressure*1.55+(b.hands.length>1?.26:0)));
      const stage=b.charge<.34?1:b.charge<.7?2:3;
      b.mark.growth=Math.max(b.mark.growth,.22+.78*b.charge);
      if(b.mark.stage<stage){
        b.mark.stage=stage;CrispAudio.fissure(stage,b.x);
      }
      if(elapsed<116||b.charge<1||now<b.next)return;
      this.counts[b.depth]++;
      b.depth++;
      b.mark.depth=b.depth;
      const frame=b.mark.frame,[nx,ny,nz]=turn(this.view,frame[6],frame[7],frame[8]);
      b.fracture={x:b.x+b.r*nx,y:b.y+b.r*ny,z:b.z+b.r*nz,
        nx,ny,nz,r:b.r*(b.depth===1?.43:b.depth===2?.68:1)};
      const left=3*this.total-this.counts.reduce((a,c)=>a+c,0);
      this.remaining=left?Math.max(1,Math.min(99,Math.round(100*left/(3*this.total)))):0;
      b.next=now+214;b.velocity=-4.9;
      if(b.depth===2){
        // The last layer reveals the same coloured material that will
        // later leave the socket. Do not replace it when the shell opens.
        b.filling=new PearlGel(b,this.slow);
        b.filling.bindVolume(null,this.view,0);
        this.sizeGel(b);
      }else if(b.depth===3){
        b.wax=null;
        b.gel=b.filling;
        for(const p of b.hands)this.grip(p,true);
        this.done++;
      }
      onPeel(b);
    }
    update(now,dt,onPeel){
      if(this.mount)for(const b of this.loose)if(!b.gel&&b.hands.length)
        this.mount.carry(b,now,dt,this);
      for(const b of this.balls)if(b.gel&&b.hands.length)this.guide(b,dt);
      let moving=this.fly(dt,now);
      // Re-sample a few fillings per frame when a whole opened bag turns.
      // The next touch always brings its own sphere up to date immediately.
      for(let i=0;i<3&&this.pending.size;i++)this.refresh(this.pending.values().next().value);
      if(this.pending.size)moving=true;
      if(!this.mount&&this.loose.length===this.order.length&&this.empty<1){
        this.empty=Math.min(1,this.empty+dt*3.4);moving=true;
      }
      for(const b of this.order){
        if(b.hands.length&&!b.gel)this.peel(b,now,onPeel);
        if(b.gel){
          const changed=b.fusion?this.softenJoin(b,dt):b.gel.move(b.hands.map(p=>this.moveGrip(p)),dt);
          if(pool(b,changed)||changed){b.gel.draw();moving=true;}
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
    paintBall(b){
      const ctx=this.ctx;
      if(this.sealed&&b.joined){
        ctx.save();ctx.clip(this.rim);
        this.paintPiece(b);
        ctx.restore();
      }else this.paintPiece(b);
    }
    paintPiece(b){
      const ctx=this.ctx;
      if(b.fusion?.approach&&b.fusion.time<.35){
        const t=b.fusion.time/.35,travel=t*t*(3-2*t);
        const radius=1-.47*travel**3,fade=clamp((t-.65)/.35,0,1);
        ctx.save();ctx.globalAlpha*=1-fade;
        for(const p of b.fusion.approach){
          const x=p.x+(b.x-p.x)*travel,y=p.y+(b.y-p.y)*travel+.12*Math.sin(Math.PI*t);
          const rx=p.rx*radius,ry=p.ry*radius;
          ctx.drawImage(p.image,x-rx,-y-ry,2*rx,2*ry);
        }
        ctx.restore();
        if(!fade)return;
      }
      ctx.save();ctx.translate(b.x,-b.y);
      if(b.fusion?.approach)ctx.globalAlpha*=clamp((b.fusion.time-.2275)/.1225,0,1);
      if(b.free){
        const f=b.free;
        const contact=clamp(1-(f.y-this.floor-f.r)/(f.r*.83),0,1);
        const stretch=clamp(Math.abs(f.vy)*.014,0,.1)*(1-contact);
        ctx.translate(0,contact*f.r*.19*b.compression);
        ctx.scale(f.scale*(1-.51*stretch)*f.sx,f.scale*(1+stretch)*f.screenY);
        ctx.rotate((1-contact)*(.195*Math.sin(f.roll)+clamp(f.vx*.029,-.12,.12)));
      }
      ctx.scale(b.r*(1+.085*b.compression),b.r*(1-.19*b.compression));
      if(this.mount&&b.hands.length&&!b.gel){
        const zoom=1+Math.max(0,b.compression)*.49;
        ctx.scale(zoom,zoom);
      }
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
        if(this.mount)this.mount.paint(ctx,b);
        else{
          ctx.drawImage(sphere(b,this.item.coat),-1,-1,2,2);
          ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.clip();
          print(ctx,b,this.view);
        }
        if(b.mark)wax(ctx,b,this.view);
      }
      ctx.restore();
    }
    draw(scale){
      const ctx=this.ctx,{width,height}=ctx.canvas,u=this.unit*scale;
      ctx.clearRect(0,0,width,height);
      ctx.save();ctx.translate(width/2,height/2+.24*u);ctx.scale(u,u);
      if(this.mount)this.mount.draw();
      else if(this.empty<1){
        if(this.rotate){
          this.hasCover=wrapper(this,this.view);
          if(!this.stick)this.rim=outline(this.view,this);
          this.rotate=false;
        }
        if(this.sealed&&this.order.length===1){
          const b=this.order[0];
          b.x=this.pocket.mid*.72;b.y=this.pocket.floor+.98*b.r;
        }
        ctx.save();ctx.globalAlpha=1-this.empty;
        if(!this.slow)ctx.translate(0,-.23*this.empty*this.empty);
        if(!this.stick){
          const tint=ctx.createRadialGradient(0,-.007,.32,0,-.007,1.07);
          tint.addColorStop(0,'#68456761');tint.addColorStop(.56,'#80658a25');tint.addColorStop(1,'#fff4e84f');
          ctx.fillStyle=tint;ctx.fill(this.rim);
        }
        // The knot must pass behind the uppermost sweets when the bag
        // turns over. A skewer runs through the centres of its fruit.
        let behind=this.stick;
        if(behind)packaging(ctx,this);
        for(const b of this.order)if(!b.free&&!(b.gel&&b.hands.length)){
          if(!behind&&b.z>this.neck[2]){packaging(ctx,this);behind=true;}
          this.paintBall(b);
        }
        if(!this.stick){
          ctx.strokeStyle='#edffffbb';ctx.lineWidth=.011;ctx.stroke(this.rim);
          ctx.strokeStyle='#9be0fe52';ctx.lineWidth=.031;ctx.stroke(this.rim);
        }
        if(!behind)packaging(ctx,this);
        // A raised lip follows the hand over its neighbours. Keep the
        // visible top surface and the finger's hit test in agreement.
        for(const b of this.order)if(!b.free&&b.gel&&b.hands.length)this.paintBall(b);
        ctx.restore();
      }
      if(this.loose.length){
        if(!this.mount?.overhead)for(const b of this.loose)groundShade(ctx,b,this.floor);
        else for(const b of this.loose){
          const r=b.r;
          const shade=ctx.createRadialGradient(b.x,-b.y,r*.26,b.x+.07*r,-b.y+.19*r,1.21*r);
          shade.addColorStop(0,'#8d3519af');shade.addColorStop(.67,'#92401c73');shade.addColorStop(1,'#7c3d2100');
          circle(ctx,b.x+.07*r,-b.y+.19*r,1.21*r,shade);
        }
        // Keep the contact solver's order independent of skipped paint frames.
        const order=[...this.loose].sort((a,b)=>a.hands.length-b.hands.length||a.free.z-b.free.z);
        for(const b of order)this.paintBall(b);
      }
      ctx.restore();this.dirty=false;
    }
  }
  return PearlTray;
})();
