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
  function nearest(cells,bins,x,y,z){
    // Kinks stay on the material as the camera moves.
    x+=.038*wave(9*y+3*z)+.015*wave(19*z-11*y);
    y+=.037*wave(7*z+6*x)+.014*wave(22*x-13*z);
    z+=.038*wave(8*x-4*y)+.013*wave(21*y+5*x);
    const i=floor(x/BIN),j=floor(y/BIN),k=floor(z/BIN),key=16896+i+32*j+1024*k;
    const set=bins[key]??(bins[key]=candidates(cells,i,j,k));
    let d=Infinity,id=0;
    for(let n=0;n<set.length;n++){
      const c=set[n],r=(x-c.x)**2+(y-c.y)**2+(z-c.z)**2;
      if(r<d){id=c.id;d=r;}
    }
    return id;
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
        let v=start,previous=false;
        do{
          const i=v>>1,vertical=v&1;
          const x=3*(i%N+(vertical?.5:1)),y=3*((i>>8)+(vertical?1:.5));
          if(v===start)path.moveTo(x,y);else path.lineTo(x,y);
          const a=owners[i],b=owners[i+(vertical?N:1)];
          const inside=a&&b&&max(depths[a],depths[b])===layer;
          if(previous&&inside)rim.lineTo(x,y);else rim.moveTo(x,y);
          previous=inside;
          const next=links[v];links[v]=0;v=next;
        }while(v!==start&&v);
        path.closePath();
      }
    }
  }

  // A ray is sampled in short strokes on the mesh. Break it at occlusions
  // so it cannot jump from a beak or handle onto a distant face.
  function grow(shell,mark){
    const {projection,owners,depths}=shell;
    function step(p,angle,length,fine){
      if(!p)return null;
      const start=projection.project(p),steps=Math.ceil(length/.019);
      const dx=Math.cos(angle)*length/steps,dy=Math.sin(angle)*length/steps;
      for(let i=1;i<=steps;i++){
        const x=start.x+dx*i,y=start.y+dy*i,q=projection.locate(x,y);
        if(!q||distance(p,q)>.012)return null;
        const id=owners[pixel(x,y)];
        if(depths[id]===mark.depth)mark.lines.push({a:p,b:q,id,fine});
        p=q;
      }
      return p;
    }
    for(const ray of mark.rays){
      if(mark.level>1){
        const angle=ray.angle+(random()<.5?-.79:.79);
        const joint=step(ray.tip,angle,.03+.024*random(),true);
        step(joint,angle+random()-.5,.024+.035*random(),true);
        ray.angle+=(random()-.5)*.65;
      }
      const bend=random()<.5?-.42:.42;
      for(const a of [.4,-1,.6]){
        const len=mark.level===1?.03+.055*random():.023+.033*random();
        ray.tip=step(ray.tip,ray.angle+bend*a,len,mark.level===3);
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
      for(let j=1;j<N-1;j++){
        const dy=1.6-CY-(j+.5)*STEP;
        for(let i=1;i<N-1;i++){
          const p=j*N+i,z=depth[p];
          if(z===-Infinity)continue;
          const x=(i+.5)*STEP-1.25;
          const id=nearest(cells,bins,x*m[0]+dy*m[1]+z*m[2],
            x*m[3]+dy*m[4]+z*m[5]+CY,x*m[6]+dy*m[7]+z*m[8]);
          owners[p]=id;visible[id]++;
        }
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
        const rays=Array.from({length:6},(_,i)=>({angle:start+(i+random()*.45)*Math.PI/3,tip:p}));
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
      for(const c of chips)depths[c.id]=++c.depth;
      this.live=this.live.filter(c=>c.depth<LAYERS);
      this.units-=chips.length;
      this.remaining=this.units?max(1,min(99,Math.round(100*this.units/(this.total*LAYERS)))):0;
      this.marks=this.marks.filter(m=>depths[m.id]===m.depth);
      this.paint(true);
      return chips.map(c=>({...projection.project(c),depth:c.depth}));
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
      const rays=new Path2D(),branches=new Path2D();
      for(const m of this.marks)for(const s of m.lines){
        if(depths[s.id]!==m.depth)continue;
        const a=projection.project(s.a),b=projection.project(s.b);
        if(!(abs(a.z-projection.depth[pixel(a.x,a.y)])<.042&&
             abs(b.z-projection.depth[pixel(b.x,b.y)])<.042))continue;
        const path=s.fine?branches:rays;
        path.moveTo((a.x+1.25)*SCALE,(1.6-a.y)*SCALE);
        path.lineTo((b.x+1.25)*SCALE,(1.6-b.y)*SCALE);
      }
      this.fissures.addPath(rays);this.fissures.addPath(branches);
      for(let i=0;i<LAYERS;i++){
        ctx.fillStyle=['#550000','#aa0000','#ff0000'][i];ctx.fill(this.peels[i]);
      }
      ctx.save();
      ctx.lineJoin=ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
      const stroke=(path,width,color,dx=0,dy=0)=>{
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setTransform(1,0,0,1,dx,dy);ctx.stroke(path);
      };
      stroke(branches,2.3,'#00c500');stroke(branches,1.5,'#0000df',-1.1,-1.6);
      stroke(rays,3.9,'#00f200');stroke(rays,2.4,'#0000df',-1.8,-2.1);
      for(let i=0;i<LAYERS;i++){
        const rim=this.rims[i];
        stroke(rim,3.1+i*.25,'#00ac00');
        ctx.setTransform(1,0,0,1,0,0);ctx.save();
        ctx.clip(this.peels[i]);
        stroke(rim,11+i*2,'#003300',1.5,2.7);
        stroke(rim,6+i,'#005200',1,1.5);
        ctx.restore();
        stroke(rim,2.6,'#0000f0',-1.6,-2.2);
        stroke(rim,1.4,'#000066',1.3,1.5);
      }
      ctx.restore();
    }
  };
})();
