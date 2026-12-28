(() => {
  'use strict';
  const N=256, STEP=2.5/N, SIZE=N*3, SCALE=SIZE/2.5, CY=.24;
  const LAYERS=3, COUNT=156, BIN=.16;
  const {abs,floor,min,max,random}=Math;
  const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2;
  const pixel=(x,y)=>floor((1.6-y)/STEP)*N+floor((x+1.25)/STEP);
  const paths=()=>[new Path2D(),new Path2D(),new Path2D()];

  // Sample the outside of the model from six directions, including vertical
  // walls and the undersides of overhangs. Interior triangles never get wax.
  function seeds(projection){
    const points=[], cells=[], front=projection.view.slice();
    function sample(){
      const {view:m,depth,back}=projection;
      for(let k=0;k<6000;k++){
        const i=floor(random()*N*N);
        if(depth[i]===-Infinity)continue;
        const x=(i%N+.5)*STEP-1.25,y=1.6-(floor(i/N)+.5)*STEP-CY;
        const z=random()<.5?depth[i]:back[i];
        points.push({x:x*m[0]+y*m[1]+z*m[2],y:x*m[3]+y*m[4]+z*m[5]+CY,z:x*m[6]+y*m[7]+z*m[8]});
      }
    }
    sample();
    projection.setView([0,0,-1, 0,1,0, 1,0,0]);sample();
    projection.setView([1,0,0, 0,0,1, 0,-1,0]);sample();
    projection.setView(front);
    // Best candidates keep chip sizes similar without imposing a regular grid.
    for(let id=1;id<=COUNT;id++){
      let best,score=-1;
      for(let k=0;k<24;k++){
        const p=points[floor(random()*points.length)];
        let d=Infinity;
        for(const c of cells){
          d=min(d,distance(c,p));
          if(d<=score)break;
        }
        if(d>score){best=p;score=d;}
      }
      cells.push({...best,id,depth:0});
    }
    return cells;
  }

  // Each search bin caches only seeds that can win a Voronoi test inside it.
  function candidates(cells,i,j,k){
    const middle={x:(i+.5)*BIN,y:(j+.5)*BIN,z:(k+.5)*BIN};
    let d=Infinity;
    for(const c of cells)d=min(d,distance(c,middle));
    const limit=(Math.sqrt(d)+Math.sqrt(3)*BIN)**2;
    return cells.filter(c=>distance(c,middle)<=limit);
  }
  const wave=x=>abs(x-floor(x)-.5)-.25;
  function nearest(cells,bins,x,y,z,samples,idx){
    // Kinks stay on the material as the camera moves.
    x+=.038*wave(9*y+3*z)+.015*wave(19*z-11*y);
    y+=.037*wave(7*z+6*x)+.014*wave(22*x-13*z);
    z+=.038*wave(8*x-4*y)+.013*wave(21*y+5*x);
    samples[idx]=x;samples[idx+1]=y;samples[idx+2]=z;
    const i=floor(x/BIN),j=floor(y/BIN),k=floor(z/BIN),key=16896+i+32*j+1024*k;
    const set=bins[key]??(bins[key]=candidates(cells,i,j,k));
    let d=Infinity,id=0;
    for(let n=0;n<set.length;n++){
      const c=set[n],r=(x-c.x)**2+(y-c.y)**2+(z-c.z)**2;
      if(r<d){id=c.id;d=r;}
    }
    return id;
  }

  // Solve the bisector in warped material coordinates. The depth grid is
  // only for finding neighbours, never the resolution of the fracture.
  function crossing(shell,p,q,key){
    const {cells,owners,samples,projection,cuts}=shell;
    if(!owners[p]||!owners[q]||owners[p]===owners[q]||
       abs(projection.depth[p]-projection.depth[q])>.069)return;
    const a=cells[owners[p]-1],b=cells[owners[q]-1];
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
    const mid=.5*(x*(a.x+b.x)+y*(a.y+b.y)+z*(a.z+b.z));
    const i=3*p,j=3*q;
    const l=mid-x*samples[i]-y*samples[i+1]-z*samples[i+2];
    const r=x*samples[j]+y*samples[j+1]+z*samples[j+2]-mid;
    cuts[key]=max(.006,min(.994,l/max(.0000001,l+r)));
  }
  const cx=(key,t)=>3*((key>>1)%N+.5+(key&1?0:t));
  const cy=(key,t)=>3*((key>>9)+.5+(key&1?t:0));

  // Fit the local slope and trace the exact projected outline of each loose
  // fragment. The seed itself may be hidden behind an eye, wing or decoration.
  function detach(shell,cell){
    const {projection,owners,links,edges}=shell;
    const {depth,triangle,mesh}=projection,id=cell.id;
    const q={...projection.project(cell),depth:cell.depth,visible:false,faces:[]};
    if(shell.visible[id]<4)return q;
    let n=0,x=0,y=0,z=0,xx=0,yy=0,xy=0,xz=0,yz=0,k=0;
    const add=(a,b)=>{edges[k++]=a;links[a]=b;};
    const {left,right,top,bottom}=cell;
    for(let j=top-1;j<=bottom;j++)for(let i=left-1;i<=right;i++){
      const p=j*N+i;
      const a=owners[p]===id&&depth[p]!==-Infinity;
      const b=owners[p+1]===id&&depth[p+1]!==-Infinity;
      const c=owners[p+N+1]===id&&depth[p+N+1]!==-Infinity;
      const d=owners[p+N]===id&&depth[p+N]!==-Infinity;
      if(a){
        n++;x+=i;y+=j;z+=depth[p];
        xx+=i*i;yy+=j*j;xy+=i*j;xz+=i*depth[p];yz+=j*depth[p];
      }
      if(a===b&&b===c&&c===d)continue;
      const t=p*2,l=t+1,r=t+3,h=t+2*N;
      if(a&&!b)add(t,!d?l:!c?h:r);
      if(b&&!c)add(r,!a?t:!d?l:h);
      if(c&&!d)add(h,!b?r:!a?t:l);
      if(d&&!a)add(l,!c?h:!b?r:t);
    }
    x/=n;y/=n;xx-=x*x*n;yy-=y*y*n;xy-=x*y*n;xz-=x*z;yz-=y*z;
    const det=max(.01,xx*yy-xy*xy)*STEP;
    q.sx=max(-1.7,min(1.7,(xz*yy-yz*xy)/det));
    q.sy=max(-1.7,min(1.7,(xz*xy-yz*xx)/det));
    let best=Infinity,index;
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const p=j*N+i,d=(i-x)**2+(j-y)**2;
      if(d<best&&owners[p]===id&&depth[p]!==-Infinity){index=p;best=d;}
    }
    q.x=(index%N+.5)*STEP-1.25;q.y=1.6-((index>>8)+.5)*STEP;q.z=depth[index];
    const v=mesh.indices[triangle[index]]*11;
    q.tint=[mesh.vertices[v+6],mesh.vertices[v+7],mesh.vertices[v+8]];
    q.visible=true;
    for(let e=0;e<k;e++){
      const start=edges[e];
      if(!links[start])continue;
      let u=start,area=0;
      const loop=[];
      do{
        const t=shell.cuts[u]||.5;
        const x=cx(u,t)/SCALE-1.25,y=1.6-cy(u,t)/SCALE;
        loop.push({x,y});
        const next=links[u];links[u]=0;u=next;
      }while(u&&u!==start);
      for(let i=0,j=loop.length-1;i<loop.length;j=i++)area+=loop[i].x*loop[j].y-loop[i].y*loop[j].x;
      if(area>.0012)q.faces.push(loop.reverse());
    }
    return q;
  }

  // Trace directed marching-squares contours. Each crossing has exactly one
  // successor, so the paths clip the lit gel without seams or interior lines.
  function contours(shell){
    const {owners,depths,links,edges}=shell;
    for(let layer=1;layer<=LAYERS;layer++){
      const path=shell.peels[layer-1],rim=shell.rims[layer-1];
      let count=0;
      const add=(i,j)=>{links[i]=j;edges[count++]=i;};
      for(let i=0;i<N*(N-1);i++){
        const a=depths[owners[i]]>=layer,b=depths[owners[i+1]]>=layer;
        const c=depths[owners[i+N+1]]>=layer,d=depths[owners[i+N]]>=layer;
        if(a===b&&b===c&&c===d)continue;
        const top=i*2,left=top+1,right=top+3,bottom=top+2*N;
        if(a&&!b)add(top,!d?left:!c?bottom:right);
        if(b&&!c)add(right,!a?top:!d?left:bottom);
        if(c&&!d)add(bottom,!b?right:!a?top:left);
        if(d&&!a)add(left,!c?bottom:!b?right:top);
      }
      if(layer===LAYERS)shell.hasOpening=count>0;
      for(let k=0;k<count;k++){
        const start=edges[k];
        if(!links[start])continue;
        let v=start;
        const cut=shell.cuts;
        const loop=[];
        do{
          const i=v>>1,vertical=v&1;
          const t=cut[v]||.5,x=cx(v,t),y=cy(v,t);
          const a=owners[i],b=owners[i+(vertical?N:1)];
          const inside=a&&b&&max(depths[a],depths[b])===layer;
          loop.push({x,y,inside});
          const next=links[v];links[v]=0;v=next;
        }while(v!==start&&v);
        const first=loop[0],last=loop[loop.length-1];
        let x=(last.x+first.x)/2,y=(last.y+first.y)/2;
        path.moveTo(x,y);rim.moveTo(x,y);
        for(let j=0;j<loop.length;j++){
          const p=loop[j],q=loop[(j+1)%loop.length];
          x=(p.x+q.x)/2;y=(p.y+q.y)/2;
          path.quadraticCurveTo(p.x,p.y,x,y);
          if(p.inside)rim.quadraticCurveTo(p.x,p.y,x,y);else rim.moveTo(x,y);
        }
        path.closePath();
      }
    }
  }

  // Grow the same tapered tips with pressure. Stop at occlusion boundaries.
  function grow(shell,mark){
    const {projection,owners,depths}=shell;
    function step(ray,angle,length,width,endWidth){
      if(!ray.tip)return;
      const origin=projection.project(ray.tip),count=Math.ceil(length/.015);
      const dx=Math.cos(angle)*length/count,dy=Math.sin(angle)*length/count;
      for(let i=1;i<=count;i++){
        const x=origin.x+dx*i,y=origin.y+dy*i,q=projection.locate(x,y);
        if(!q||distance(ray.tip,q)>.0046){ray.tip=null;break;}
        const id=owners[pixel(x,y)];
        if(!id||depths[id]!==mark.depth){ray.tip=null;break;}
        const w=width+(endWidth-width)*(i-.5)/count;
        mark.lines.push({a:ray.tip,b:q,id,w,level:mark.level});
        ray.tip=q;
      }
    }
    const level=mark.level;
    for(const ray of mark.rays){
      if(!ray.tip)continue;
      const n=3+floor(3*random()),width=ray.factor*(level===1?2.85:level===2?1.92:1.24);
      const len=(level===1?.186:.126)*(.68+.62*random())*ray.factor;
      let bend=(random()-.5)*.32;
      for(let i=0;i<n&&ray.tip;i++){
        const dir=ray.angle+bend,w=width*(1-.70*i/n);
        step(ray,dir,len/n*(.61+.78*random()),w,w-.70*width/n);
        if(i===n-2&&ray.tip&&random()<.23+.23*level){
          const twig={tip:ray.tip};
          const angle=dir+(random()<.5?-1:1)*(.46+.54*random());
          step(twig,angle,.022+.028*random(),width*.54,.69);
          step(twig,angle+.65*(random()-.5),.022+.037*random(),.69,.24);
        }
        bend=bend*.29+(random()-.5)*.77;
      }
      ray.angle+=bend*.52;
    }
  }

  // Join subpixel crossings at the true seams between chips. At triple
  // points all three paths meet at a shared vertex.
  function fork(shell,paths){
    const {projection,depths,owners,cells,marks,cuts}=shell;
    const sources=[];
    for(const m of marks.slice(-8))if(depths[m.id]===m.depth)
      sources.push({...projection.project(m),radius:m.level===1?.113:.13*m.level-.065});
    for(const c of cells)if(c.stress>.18)
      sources.push({...projection.project(c),radius:.253*c.stress});
    if(!sources.length)return;
    const {depth}=projection,keys=new Uint32Array(4);
    for(let k=0;k<shell.seamCount;k++){
      const p=shell.seams[k],x=(p%N+1)*STEP-1.25,y=1.6-((p>>8)+1)*STEP,z=depth[p];
      let strength=0;
      for(const s of sources){
        const r=(x-s.x)**2+(y-s.y)**2+(z-s.z)**2;
        if(r<s.radius*s.radius)strength=max(strength,1-r/(s.radius*s.radius));
      }
      if(strength<=0)continue;
      let n=0;
      for(const key of [p*2,p*2+3,(p+N)*2,p*2+1])if(cuts[key])keys[n++]=key;
      if(n<2)continue;
      let u=0,v=0;
      for(let i=0;i<n;i++){
        const key=keys[i],t=cuts[key];
        u+=cx(key,t);v+=cy(key,t);
      }
      u/=n;v/=n;
      const path=paths[min(3,floor(strength*4))];
      for(let i=0;i<n;i++){
        const key=keys[i],a=key>>1,b=a+((key&1)?N:1);
        if(depths[owners[a]]===LAYERS||depths[owners[a]]!==depths[owners[b]])continue;
        path.moveTo(cx(key,cuts[key]),cy(key,cuts[key]));path.lineTo(u,v);
      }
    }
  }

  window.WaxVolume=class WaxVolume {
    constructor(projection){
      this.projection=projection;
      this.canvas=document.createElement('canvas');
      this.canvas.width=this.canvas.height=SIZE;
      this.ctx=this.canvas.getContext('2d',{alpha:false});
      this.cells=seeds(projection);
      this.live=this.cells.slice();
      this.total=this.cells.length;this.units=this.total*LAYERS;this.remaining=100;
      this.bins=[];
      this.owners=new Uint8Array(N*N);
      this.depths=new Uint8Array(this.total+1);
      this.visible=new Uint16Array(this.total+1);
      this.seams=new Uint16Array(N*N);
      this.seamCount=0;
      this.samples=new Float32Array(N*N*3);
      this.cuts=new Float32Array(N*N*2);
      this.edges=new Uint32Array(2*N*N);
      this.links=new Uint32Array(2*N*N);
      this.marks=[];
      this.peels=paths();this.holes=this.peels[2];
      this.rims=paths();this.lip=null;this.fissures=new Path2D();
      this.mapped=false;
    }

    map(){
      if(this.mapped)return;
      const {cells,bins,owners,visible}=this;
      const {view:m,depth}=this.projection;
      visible.fill(0);owners.fill(0);
      for(const c of cells){c.left=c.top=N;c.right=c.bottom=0;}
      for(let j=1;j<N-1;j++){
        const dy=1.6-CY-(j+.5)*STEP;
        for(let i=1;i<N-1;i++){
          const p=j*N+i,z=depth[p];
          if(z===-Infinity)continue;
          const x=(i+.5)*STEP-1.25;
          const id=nearest(cells,bins,x*m[0]+dy*m[1]+z*m[2],
            x*m[3]+dy*m[4]+z*m[5]+CY,x*m[6]+dy*m[7]+z*m[8],this.samples,p*3);
          owners[p]=id;visible[id]++;
          const cell=cells[id-1];
          cell.left=min(cell.left,i);cell.right=max(cell.right,i);
          cell.top=min(cell.top,j);cell.bottom=max(cell.bottom,j);
        }
      }
      this.seamCount=0;
      this.cuts.fill(0);
      for(let p=N;p<N*(N-1);p++){
        const a=owners[p];
        if(a!==owners[p+1])crossing(this,p,p+1,p*2);
        if(a!==owners[p+N])crossing(this,p,p+N,p*2+1);
        if(!a||!owners[p+1]||!owners[p+N]||!owners[p+N+1])continue;
        if(a!==owners[p+1]||a!==owners[p+N]||a!==owners[p+N+1])this.seams[this.seamCount++]=p;
      }
      // Cover subpixel differences between the GPU silhouette and hit map.
      for(let p=N+1;p<N*(N-1)-1;p++){
        if(depth[p]!==-Infinity||!(p%N)||p%N===N-1)continue;
        if(depth[p-1]!==-Infinity)owners[p]=owners[p-1];
        else if(depth[p+1]!==-Infinity)owners[p]=owners[p+1];
        else if(depth[p-N]!==-Infinity)owners[p]=owners[p-N];
        else if(depth[p+N]!==-Infinity)owners[p]=owners[p+N];
      }
      this.mapped=true;
    }

    reproject(){
      this.mapped=false;
      if(!this.remaining||(this.remaining===100&&!this.marks.length))return;
      this.map();this.paint(true);
    }
    depthAt(x,y){
      if(!this.remaining)return LAYERS;
      if(this.remaining===100||!this.projection.hit(x,y))return 0;
      this.map();
      return this.depths[this.owners[pixel(x,y)]];
    }
    exposed(x,y){return this.depthAt(x,y)===LAYERS;}

    crackAt(x,y,level=1){
      if(this.exposed(x,y))return false;
      const p=this.projection.locate(x,y);
      if(!p)return false;
      this.map();
      const id=this.owners[pixel(x,y)],depth=this.depths[id];
      let mark=this.marks.find(m=>m.id===id&&m.depth===depth&&distance(p,m)<.015);
      if(!mark){
        const start=random()*Math.PI*2;
        const n=random()<.45?4:5;
        const rays=Array.from({length:n},(_,i)=>({
          angle:start+(i+random()*.62)*Math.PI*2/n,tip:p,factor:.76+random()*.47}));
        mark={...p,id,depth,level:0,rays,lines:[]};
        this.marks.push(mark);
      }
      level=min(3,level);
      if(level<=mark.level)return false;
      while(mark.level<level){mark.level++;grow(this,mark);}
      this.paint(false);
      return true;
    }

    breakAt(x,y,count=1){
      if(!this.live.length||count<=0)return [];
      this.map();
      const {projection,depths,visible}=this;
      const p=projection.locate(x,y);
      if(!p)return [];
      const touch=this.owners[pixel(x,y)],near=[],far=[];
      let visibleCount=0;
      for(const c of this.cells){
        const face=visible[c.id]>3||c.id===touch;
        if(face)visibleCount++;
        if(c.depth===LAYERS)continue;
        c.score=c.id===touch?-1:distance(c,p);
        (face?near:far).push(c);
      }
      const order=(a,b)=>a.score-b.score;
      near.sort(order);far.sort(order);
      // A sustained squeeze eventually propagates around the far side. Keep
      // some visible wax until the last few chips so progress remains legible.
      const front=near.length>.7*visibleCount?count:max(1,Math.round(count*near.length/this.live.length));
      const chips=near.slice(0,max(front,count-far.length));
      chips.push(...far.slice(0,count-chips.length));
      for(const c of this.cells)if(c.stress)c.stress*=.59;
      for(const c of chips){depths[c.id]=++c.depth;c.stress=1;}
      const fragments=chips.map(c=>detach(this,c));
      this.live=this.live.filter(c=>c.depth<LAYERS);
      this.units-=chips.length;
      this.remaining=this.units?max(1,min(99,Math.round(100*this.units/(this.total*LAYERS)))):0;
      // A neighbouring chip keeps the part of a crack that reached it.
      // Only retire a line once its own layer has actually fallen away.
      this.marks=this.marks.filter(m=>{
        m.lines=m.lines.filter(s=>depths[s.id]===m.depth);
        return depths[m.id]===m.depth||m.lines.length>0;
      });
      this.paint(true);
      return fragments;
    }

    paint(changed){
      const {ctx,projection,depths}=this;
      ctx.fillStyle=this.remaining?'#000':'#f00';
      ctx.fillRect(0,0,SIZE,SIZE);
      this.fissures=new Path2D();
      if(changed&&this.remaining<100){
        this.peels=paths();this.holes=this.peels[2];
        this.rims=paths();this.lip=this.rims[2];
        if(!this.remaining){this.holes.rect(0,0,SIZE,SIZE);return;}
        contours(this);
      }
      const bands=Array.from({length:8},()=>new Path2D());
      fork(this,bands);
      for(const m of this.marks)for(const s of m.lines){
        if(depths[s.id]!==m.depth)continue;
        const a=projection.project(s.a),b=projection.project(s.b);
        if(!(abs(a.z-projection.depth[pixel(a.x,a.y)])<.042&&
             abs(b.z-projection.depth[pixel(b.x,b.y)])<.042))continue;
        const width=s.w*(1+.31*(m.level-s.level));
        const path=bands[min(7,max(0,Math.round(width*1.93)-1))];
        path.moveTo((a.x+1.25)*SCALE,(1.6-a.y)*SCALE);
        path.lineTo((b.x+1.25)*SCALE,(1.6-b.y)*SCALE);
      }
      this.bands=bands;
      for(const path of bands)this.fissures.addPath(path);
      for(let i=0;i<LAYERS;i++){
        ctx.fillStyle=['#550000','#aa0000','#ff0000'][i];ctx.fill(this.peels[i]);
      }
      ctx.save();
      ctx.lineJoin=ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
      const stroke=(path,width,color,dx=0,dy=0)=>{
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setTransform(1,0,0,1,dx,dy);ctx.stroke(path);
      };
      // Recessed core, a contact penumbra, and a narrow illuminated bevel.
      bands.forEach((path,i)=>{
        const w=.73+i*.49;
        stroke(path,w+2.2,'#001800');
        stroke(path,w,'#00d700');
        stroke(path,max(.68,w*.44),'#0000ab',-.37*w-.28,-.5*w-.19);
      });
      for(let i=0;i<LAYERS;i++){
        const rim=this.rims[i];
        if(i===2){
          // The side wall recedes in steps from the glaze to the filling.
          // Clip to the outside so a narrow opening keeps its actual width.
          const outside=new Path2D(this.holes);outside.rect(0,0,SIZE,SIZE);
          ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clip(outside,'evenodd');
          ctx.globalCompositeOperation='source-over';
          stroke(rim,14,'#553529',-1.1,-2.1);
          stroke(rim,11,'#554100',-.8,-1.72);
          stroke(rim,8,'#aa2a27',-.6,-1.18);
          stroke(rim,5,'#aa7400',-.3,-.69);
          ctx.restore();
        }
        stroke(rim,2.35+i*.18,'#009600');
        ctx.setTransform(1,0,0,1,0,0);ctx.save();
        ctx.clip(this.peels[i]);
        stroke(rim,11+i*2,'#003300',1.5,2.7);
        stroke(rim,6+i,'#005200',1,1.5);
        ctx.restore();
        stroke(rim,2.1,'#0000a8',-1.4,-1.9);
        stroke(rim,1.15,'#000035',1.2,1.6);
      }
      ctx.restore();
    }
  };
})();
