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
    const rays=[new Path2D(),new Path2D(),new Path2D()];
    const contour=[];
    const spin=Math.random()*tau;
    for(let k=0;k<6;k++){
      let a=spin+(k+.42*Math.random())*tau/6, u=0,v=0;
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
    return {frame,rays,contour,stage:1,depth:0};
  }
  // Every segment has an outer and inner lip. Project the wall between the
  // two loops and light each face from the same upper-left softbox.
  function crossSection(ctx,b,m,layer){
    const large=m.depth===2;
    const r=large?(layer===1 ? .769 : .55):.487;
    const scale=1-.125/r;
    ctx.save();
    const wall=m.contour.map(([a,c,jitter])=>{
      const u=a*r*(layer===1?1:jitter),v=c*r*(layer===1?1:jitter);
      return {u,v,x:u*scale+.012,y:v*scale+.014};
    });
    const floor=new Path2D(),lip=new Path2D();
    for(const p of wall){floor.lineTo(p.x,p.y);lip.lineTo(p.u,p.v);}
    floor.closePath();lip.closePath();
    const light=ctx.createRadialGradient(-.28,-.3,0,0,0,1);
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
  function wax(ctx,b,view){
    ctx.beginPath();ctx.arc(0,0,.985,0,tau);ctx.clip();
    ctx.lineJoin=ctx.lineCap='round';
    const pressure=clamp(b.compression,0,1);
    if(pressure>.01){
      const r=.46+.51*pressure;
      ctx.globalAlpha=pressure;
      ctx.drawImage(well(),b.dx-r,b.dy-r,2*r,2*r);
      ctx.globalAlpha=1;
    }
    for(const m of b.marks)decal(ctx,view,m.frame,()=>{
      for(let i=0;i<m.stage;i++){
        const width=(.035-.0085*i)*(1+pressure*.48);
        ctx.strokeStyle='#3d1328bd';ctx.lineWidth=width;ctx.stroke(m.rays[i]);
        ctx.save();ctx.translate(.41*width,.55*width);
        ctx.strokeStyle='#fffbe6d9';ctx.lineWidth=width*.56;ctx.stroke(m.rays[i]);
        ctx.restore();
      }
      for(let i=1;i<=m.depth;i++)crossSection(ctx,b,m,i);
    });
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
  function outline(m){
    const points=bag.map(([x,y,z])=>turn(m,x,y,z)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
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
  const depthSlope=.213, perspective=z=>1+z*.105;
  function project(b){
    const f=b.free;
    f.scale=perspective(f.z);
    b.x=f.x*f.scale;b.y=f.y-depthSlope*f.z;
  }
  function detach(b,z){
    if(!b.free)b.free={
      x:b.x/perspective(z),y:b.y+depthSlope*z,z,scale:perspective(z),
      vx:0,vy:0,vz:0,roll:0,kick:false,r:b.r*.84,width:b.r*.84,
      spread:0,peak:0,age:Infinity,preload:0
    };
    return b.free;
  }
  // Momentum compresses the vertical radius. Expand the two horizontal
  // radii in proportion to conserve volume. Contacts, grip and shadow all
  // share this shape until the thick filling has recovered.
  function settle(b,floor,h){
    const f=b.free;
    if(!f.peak)return;
    const t=f.age+=h;
    if(t<.115){
      f.spread=f.peak-(f.peak-f.preload)*(1-t/.115)**2;
    }else{
      const u=clamp((t-.19-.12*f.peak)/(1.1+.47*f.peak),0,1);
      f.spread=f.peak*(1-u*u*(3-2*u));
      if(u===1)f.peak=0;
    }
    const rest=b.r*.84,k=1-.61*f.spread;
    if(f.y<=floor+f.r+.008&&f.vy<=0)f.y+=rest*k-f.r;
    f.r=rest*k;f.width=rest/Math.sqrt(k);
  }
  // The foot pools along the board while the top is still moving. Bend
  // the actual gel columns for the lip and its reflections; let the
  // collision radii carry the continuous, volume-preserving large motion.
  function pool(b,changed){
    const f=b.free,g=b.gel;
    if(!f||!g.beads||(!f.spread&&!f.shown))return false;
    if(!changed&&f.spread&&Math.abs(f.spread-(f.shown??0))<.075)return false;
    const s=f.shown=f.spread;
    for(const p of g.beads){
      if(!s){p.space=null;continue;}
      const foot=clamp(.48-p.y*.74,0,1);
      const pos=p.space??={};
      pos.x=p.x*(1+s*(.26*foot-.11));
      pos.y=p.y-s*foot*(.048+.21*p.x*p.x);
      pos.z=s*foot*(.19-.13*p.x*p.x);
    }
    g.thickness=1-.32*s;g.surfaceDirty=true;
    return true;
  }
  function groundShade(ctx,b,floor){
    const f=b.free,r=f.width*f.scale,h=Math.max(0,f.y-floor-f.r);
    ctx.save();
    ctx.translate(b.x+.067*h,-floor+depthSlope*f.z);
    ctx.scale((1.27+r*.3+.36*h+.15*Math.max(0,b.compression))*r,(.33+.23*h)*r);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#562239ab');shade.addColorStop(.5,'#61273859');shade.addColorStop(1,'#70402500');
    ctx.globalAlpha=.85/(1+4.5*h);
    circle(ctx,0,0,1,shade);ctx.restore();
  }
  function local(b,p){
    const f=b.free,unit=b.r*(f?.scale??1);
    return [(p.x-b.x)/(unit*(f?f.width/(b.r*.84):1)),(p.y-b.y)/(unit*(f?f.r/(b.r*.84):1))];
  }
  // Short substeps keep even a fast downward flick from crossing another
  // soft ball between frames. A held ball is driven by the finger.
  function separate(a,b){
    const p=a.free,q=b.free,dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
    const w=p.width+q.width,h=p.r+q.r,d2=dx*dx+dy*dy+dz*dz;
    if(d2>=w*w)return;
    const overlap=(dx*dx+dz*dz)/(w*w)+dy*dy/(h*h);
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
  class PearlTray{
    constructor(item,canvas,art,slow){
      this.ctx=canvas.getContext('2d');
      this.art=art;this.slow=slow;this.item=item;this.stick=item.pearls.length===4;
      this.balls=item.pearls.map((p,index)=>({...p,index,home:p,free:null,swirl:index*2.4,depth:0,mark:null,marks:[],gel:null,
        prints:decorations(item,index),socketZ:this.stick?p.z:rowsZ[index]??p.z,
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
      if(this.view&&this.view.every((v,i)=>v===matrix[i]))return;
      const m=this.view=Array.from(matrix);
      for(const b of this.balls)if(!b.free){
        place(b,m);
        if(b.gel?.cloud)this.pending.add(b);
      }
      this.order.sort((a,b)=>a.z-b.z);
      if(this.stick)this.axis=turn(m,Math.sin(.762),Math.cos(.762),0);
      else this.neck=turn(m,0,.7,.255);
      this.rotate=true;this.dirty=true;
    }
    refresh(b){
      if(!this.pending.delete(b)||b.free)return;
      b.gel.turn(this.view);
      b.gel.draw();
      this.dirty=true;
    }
    setTable(floor,limit,onImpact){
      this.floor=floor;this.limit=limit;this.onImpact=onImpact;
      if(this.loose.length)this.awake=Math.max(1,this.awake);
    }
    slam(){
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
        if(f.spread)f.age=1.44;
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
      const x=clamp((p.bx+.91*dx)/f.scale,-this.limit+f.width,this.limit-f.width);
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
          settle(b,this.floor,h);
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
          const side=this.limit/perspective(f.z)-f.width-.025;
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
              if(f.age>.17){
                f.age=0;f.preload=f.spread;
                f.peak=Math.max(f.spread,Math.min(1,v/6.5)*(this.slow?.73:1));
                this.awake=Math.max(this.awake,2.12);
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
      this.pending.clear();
      for(const b of this.balls)if(b.gel){
        place(b,this.view);b.free=null;b.velocity=b.compression=0;
        b.hands=[];b.gel.make();this.sizeGel(b);
        b.gel.bindVolume?.(null,this.view,0);
      }
      this.order.sort((a,b)=>a.z-b.z);
      this.dirty=true;
    }
    pick(pt){
      let nearest,score=Infinity;
      for(const b of this.balls){
        const [x,y]=local(b,pt),d=x*x+y*y;
        const inside=b.gel?d<4&&b.gel.hit(x,y):d<=1;
        if(!inside&&d>1.16**2)continue;
        // Match the painter's order. When the skewer faces the player
        // several sockets project to almost exactly the same screen point.
        const layer=b.free?(d<.72?2:-1.4)+b.free.z:d>1?-1.8:b.z;
        const cost=inside?-layer+.001*d:4+d;
        if(cost<score){nearest=b;score=cost;}
      }
      return nearest;
    }
    grip(p,light){
      const b=p.ball;
      p.soft=true;
      const [x,y]=local(b,p);
      p.gx=clamp(x,-1.5,1.5);p.gy=clamp(y,-1.5,1.5);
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
      this.refresh(b);
      b.hands.push(p);
      if(b.gel){
        this.grip(p,false);
        CrispAudio.squish(.44,b.x);
      }else{
        if(b.hands.length===1){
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
      b.velocity=3;
      this.dirty=true;
    }
    end(p,cancel){
      const b=p.ball;
      if(b.gel&&!cancel){
        if(p.x!==p.prevX||p.y!==p.prevY)this.guide(b,1/60);
        this.moveGrip(p);
        if(b.gel.move(b.hands.map(t=>t.grip),.006)){pool(b,true);b.gel.draw();}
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
      const [x,y]=local(b,p);
      p.grip.x=p.haul?p.gx+clamp(.13*(p.x-p.sx)/r,-.36,.36):x;
      p.grip.y=p.haul?p.gy+clamp(.13*(p.y-p.sy)/r,-.36,.36):y;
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
      b.mark.depth=b.depth;
      this.remaining=Math.round(100*(1-this.counts.reduce((a,c)=>a+c,0)/(3*this.total)));
      b.next=now+214;b.velocity=-4.9;
      if(b.depth===3){
        b.gel=new Slime(document.createElement('canvas'),null,b,null,.24,.8,this.slow);
        this.sizeGel(b);
        b.gel.bindVolume(null,this.view,0);
        for(const p of b.hands)this.grip(p,true);
        this.done++;
      }
      onPeel(b);
    }
    update(now,dt,onPeel){
      for(const b of this.balls)if(b.gel&&b.hands.length)this.guide(b,dt);
      let moving=this.fly(dt,now);
      // Re-sample a few fillings per frame when a whole opened bag turns.
      // The next touch always brings its own sphere up to date immediately.
      for(let i=0;i<3&&this.pending.size;i++)this.refresh(this.pending.values().next().value);
      if(this.pending.size)moving=true;
      if(this.loose.length===this.total&&this.empty<1){
        this.empty=Math.min(1,this.empty+dt*3.4);moving=true;
      }
      for(const b of this.balls){
        if(b.hands.length&&!b.gel)this.peel(b,now,onPeel);
        if(b.gel){
          const changed=b.gel.move(b.hands.map(p=>this.moveGrip(p)),dt);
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
      ctx.save();ctx.translate(b.x,-b.y);
      if(b.free){
        const f=b.free;
        const contact=clamp(1-(f.y-this.floor-f.r)/(f.r*.83),0,1);
        const stretch=clamp(Math.abs(f.vy)*.014,0,.1)*(1-contact);
        ctx.translate(0,contact*f.r*.19*b.compression);
        ctx.scale(f.scale*(1-.51*stretch)*f.width/(b.r*.84),f.scale*(1+stretch)*f.r/(b.r*.84));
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
        ctx.drawImage(sphere(b,this.item.coat),-1,-1,2,2);
        ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.clip();
        print(ctx,b,this.view);
        if(b.mark)wax(ctx,b,this.view);
      }
      ctx.restore();
    }
    draw(scale){
      const ctx=this.ctx,n=ctx.canvas.width,u=this.unit*scale;
      ctx.clearRect(0,0,n,n);
      ctx.save();ctx.translate(n/2,n/2+.24*u);ctx.scale(u,u);
      if(this.empty<1){
        if(this.rotate){
          this.hasCover=wrapper(this,this.view);
          if(!this.stick)this.rim=outline(this.view);
          this.rotate=false;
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
        for(const b of this.order)if(!b.free){
          if(!behind&&b.z>this.neck[2]){packaging(ctx,this);behind=true;}
          this.paintBall(b);
        }
        if(!this.stick){
          ctx.strokeStyle='#edffffbb';ctx.lineWidth=.011;ctx.stroke(this.rim);
          ctx.strokeStyle='#9be0fe52';ctx.lineWidth=.031;ctx.stroke(this.rim);
        }
        if(!behind)packaging(ctx,this);
        ctx.restore();
      }
      if(this.loose.length){
        for(const b of this.loose)groundShade(ctx,b,this.floor);
        // Keep the contact solver's order independent of skipped paint frames.
        const order=[...this.loose].sort((a,b)=>a.hands.length-b.hands.length||a.free.z-b.free.z);
        for(const b of order)this.paintBall(b);
      }
      ctx.restore();this.dirty=false;
    }
  }
  return PearlTray;
})();
