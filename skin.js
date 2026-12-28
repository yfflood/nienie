'use strict';

// A volume in world space, rebuilt from the same material points at each
// turn. Both renderers below see the same closed surface, including the
// undersides of folds, gaps between strands and the back of the filling.
window.GelSkin=(()=>{
  const {min,max,sqrt,floor,ceil}=Math;
  const clamp=x=>max(0,min(1,x));
  const STRIDE=13, ISO=1.87;
  const edges=Array.from({length:256},(_,mask)=>{
    const list=[];
    for(let i=0;i<8;i++)for(let d=1;d<8;d*=2){
      if((i&d)||!(((mask>>i)^(mask>>(i+d)))&1))continue;
      list.push(i,i+d,d);
    }
    return list;
  });
  const floats=n=>new Float32Array(n);

  class Volume{
    constructor(){
      this.v=floats(8192*STRIDE);
      this.index=new Uint16Array(8192*9);
      this.blur=floats(8192*8);
      this.offsets=new Int32Array(8);
      this.capacity=0;
    }
    build(gel){
      const {beads,gap}=gel;
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,near=-Infinity,far=Infinity;
      for(const p of beads){
        l=min(l,p.x);r=max(r,p.x);b=min(b,p.y);t=max(t,p.y);
        near=max(near,p.z);far=min(far,p.z);
      }
      // Leave a zero border for central differences. Anchor the lattice to
      // the volume centre so falling or sliding cannot make highlights crawl.
      const step=max(.535*gap,(r-l)/57,(t-b)/57,(near-far)/57);
      // Add cells in pairs: a growing axis keeps the same half-cell phase.
      const nx=2*ceil((r-l)/(2*step))+14, ny=2*ceil((t-b)/(2*step))+14,
            nz=2*ceil((near-far)/(2*step))+14;
      const x0=(l+r-step*(nx-1))*.5, y0=(b+t-step*(ny-1))*.5, z0=(far+near-step*(nz-1))*.5;
      const plane=nx*ny, n=plane*nz;
      if(n>this.capacity){
        this.capacity=ceil(n*1.35);
        this.field=floats(this.capacity);
        this.dye=floats(this.capacity);
        this.marble=floats(this.capacity);
        this.press=floats(this.capacity);
        this.cell=new Uint16Array(this.capacity);
      }
      if(!this.column||this.column.length<plane){
        this.column=floats(plane*2);
        this.tint=floats(plane*2);
      }
      const {field:f,dye,marble,press,cell,column,tint}=this;
      f.fill(0,0,n);dye.fill(0,0,n);press.fill(0,0,n);marble.fill(0,0,n);
      column.fill(0,0,plane);tint.fill(0,0,plane);
      const radius=2.53*gap/step, inv=1/(radius*radius);
      // Compact cubic kernels carry the colour and pressure with the mass.
      for(const p of beads){
        const x=(p.x-x0)/step,y=(p.y-y0)/step,z=(p.z-z0)/step;
        const gx=ceil(x-radius),hx=floor(x+radius),gy=ceil(y-radius),hy=floor(y+radius);
        for(let k=ceil(z-radius);k<=z+radius;k++){
          const dz=1-inv*(k-z)*(k-z);
          for(let j=gy;j<=hy;j++){
            const d=dz-inv*(j-y)*(j-y);
            if(d<=0)continue;
            let q=k*plane+j*nx+gx;
            for(let i=gx;i<=hx;i++,q++){
              const a=d-inv*(i-x)*(i-x);
              if(a<=0)continue;
              const w=a*a*a;
              f[q]+=w;dye[q]+=w*p.ink;press[q]+=w*p.press;marble[q]+=w*p.seed;
            }
          }
        }
      }
      // Integrate actual occupied lengths, rather than front-to-back bounds:
      // a pocket of air in a folded ribbon must not turn into solid syrup.
      for(let q=0;q<n;q++){
        if(f[q]<.85)continue;
        const w=step*min(1,(f[q]-.85)*.5);
        column[q%plane]+=w;tint[q%plane]+=w*dye[q]/f[q];
      }

      this.nx=nx;this.ny=ny;this.nz=nz;
      const o=this.offsets;
      o[1]=1;o[2]=nx;o[3]=1+nx;o[4]=plane;o[5]=1+plane;o[6]=nx+plane;o[7]=1+nx+plane;
      let v=this.v, count=0;
      this.used=0;
      // Surface nets. Each mixed-sign voxel owns one vertex at the average
      // of its edge intersections. Its three leading edges own the quads.
      for(let z=1;z<nz-2;z++)for(let y=1;y<ny-2;y++){
        let q=z*plane+y*nx+1;
        for(let x=1;x<nx-2;x++,q++){
          const mask=(f[q]>=ISO)|((f[q+1]>=ISO)<<1)|((f[q+nx]>=ISO)<<2)|((f[q+nx+1]>=ISO)<<3)|
            ((f[q+plane]>=ISO)<<4)|((f[q+plane+1]>=ISO)<<5)|((f[q+o[6]]>=ISO)<<6)|((f[q+o[7]]>=ISO)<<7);
          if(!mask||mask===255)continue;
          const list=edges[mask];
          let dx=0,dy=0,dz=0;
          for(let e=0;e<list.length;e+=3){
            const c=list[e], a=f[q+o[c]], h=(ISO-a)/(f[q+o[list[e+1]]]-a);
            dx+=c&1;dy+=(c>>1)&1;dz+=c>>2;
            if(list[e+2]===1)dx+=h;
            else if(list[e+2]===2)dy+=h;
            else dz+=h;
          }
          const s=3/list.length;
          dx*=s;dy*=s;dz*=s;
          let u=0,w=0,h=0,color=0,compression=0,density=0,swirl=0;
          for(let c=0;c<8;c++){
            const j=q+o[c],a=(c&1?dx:1-dx)*(c&2?dy:1-dy)*(c&4?dz:1-dz);
            u+=a*(f[j-1]-f[j+1]);w+=a*(f[j-nx]-f[j+nx]);h+=a*(f[j-plane]-f[j+plane]);
            const m=a+.10;
            density+=m*f[j];color+=m*dye[j];compression+=m*press[j];swirl+=m*marble[j];
          }
          if(count*STRIDE>=v.length){
            const larger=floats(v.length*2);
            larger.set(v);this.v=v=larger;
            this.blur=floats(16*count);
          }
          const a=count*STRIDE, scale=1/sqrt(u*u+w*w+h*h||1);
          v[a]=x0+(x+dx)*step;v[a+1]=y0+(y+dy)*step;v[a+2]=z0+(z+dz)*step;
          v[a+3]=u*scale;v[a+4]=w*scale;v[a+5]=h*scale;
          v[a+6]=color/density;v[a+7]=compression/density;
          v[a+12]=swirl/density;
          const j=y*nx+x,A=(1-dx)*(1-dy),B=dx*(1-dy),C=(1-dx)*dy,D=dx*dy;
          const thickness=A*column[j]+B*column[j+1]+C*column[j+nx]+D*column[j+nx+1];
          v[a+8]=thickness;
          v[a+9]=(A*tint[j]+B*tint[j+1]+C*tint[j+nx]+D*tint[j+nx+1])/max(.0001,thickness);
          // Ambient obscurance around concave folds and a short shadow ray
          // towards the large window. Grid distances follow particle size.
          const sx=x+dx+1.6*u*scale,sy=y+dy+1.6*w*scale,sz=z+dz+1.6*h*scale;
          const occ=this.sample(sx+5,sy,sz)+this.sample(sx-5,sy,sz)+
            this.sample(sx,sy+5,sz)+this.sample(sx,sy-5,sz)+
            this.sample(sx,sy,sz+5)+this.sample(sx,sy,sz-5);
          v[a+10]=clamp((occ-2.05)*.33+.37*this.sample(sx,sy,sz));
          v[a+11]=max(this.sample(x+dx-1.8,y+dy+2.4,z+dz+1.9),
            .85*this.sample(x+dx-3.8,y+dy+5.2,z+dz+4.2),
            .59*this.sample(x+dx-6.4,y+dy+8.7,z+dz+7.0));
          cell[q]=count++;
          if((mask^(mask>>1))&1)this.quad(q,nx,plane,mask&1);
          if((mask^(mask>>2))&1)this.quad(q,plane,1,mask&1);
          if((mask^(mask>>4))&1)this.quad(q,1,nx,mask&1);
        }
      }
      this.count=count;
      this.smooth();

      // Small trapped air pockets ride on individual material points. Fade
      // each by the mass in front of it, including any overlying fold.
      let bubbles=0;
      for(const p of beads){
        if(p.seed>=.075)continue;
        const i=(p.x-x0)/step,j=(p.y-y0)/step,k=(p.z-z0)/step;
        let weight=0;
        for(let c=k+1;c<nz&&weight<7;c++)weight+=this.sample(i,j,c);
        const visibility=clamp((7-weight)/4)*this.sample(i,j,k);
        const a=(count+bubbles)*STRIDE;
        if(visibility<.005||a>=v.length)continue;
        v[a]=p.x;v[a+1]=p.y;v[a+2]=p.z+4*gap;
        v[a+10]=-1-visibility;
        v[a+11]=gap*(.156+.39*(p.seed/.075)**2);
        bubbles++;
      }
      this.bubbles=bubbles;
    }

    sample(x,y,z){
      const {nx,ny,nz,field:f}=this;
      if(x<0||y<0||z<0||x>=nx-1||y>=ny-1||z>=nz-1)return 0;
      const i=x|0,j=y|0,k=z|0,plane=nx*ny,q=i+nx*j+plane*k;
      x-=i;y-=j;z-=k;
      const a=(1-x)*(1-y), b=x*(1-y), c=(1-x)*y, d=x*y;
      const p=q+plane;
      return clamp(((1-z)*(a*f[q]+b*f[q+1]+c*f[q+nx]+d*f[q+nx+1])+
        z*(a*f[p]+b*f[p+1]+c*f[p+nx]+d*f[p+nx+1])-.55)*.24);
    }
    quad(q,x,y,forward){
      const k=this.used, c=this.cell;
      if(k+6>this.index.length){
        const t=new Uint16Array(this.index.length*2);t.set(this.index);this.index=t;
      }
      const t=this.index;
      t[k]=t[k+3]=c[q];t[k+2]=t[k+4]=c[q-x-y];
      t[k+1]=c[q-(forward?x:y)];t[k+5]=c[q-(forward?y:x)];
      this.used+=6;
    }

    smooth(){
      // Average across the four perimeter edges only. Using the arbitrary
      // triangle diagonal would leave diagonal lines in the reflections.
      const {v,index:t,blur:b,used,count}=this;
      for(let pass=0;pass<2;pass++){
        b.fill(0,0,count*8);
        for(let k=0;k<used;k+=6){
          let i=t[k+5];
          for(let j=0;j<4;j++){
            const m=t[k+(j===3?5:j)],a=i*8,c=m*STRIDE;
            b[a]+=v[c+3];b[a+1]+=v[c+4];b[a+2]+=v[c+5];b[a+3]++;
            b[a+4]+=v[c+6];b[a+5]+=v[c+8];b[a+6]+=v[c+10];b[a+7]+=v[c+11];
            i=m;
          }
        }
        for(let i=0,a=0,c=0;i<count;i++,a+=8,c+=STRIDE){
          const w=b[a+3]*.48,x=b[a]+w*v[c+3],y=b[a+1]+w*v[c+4],z=b[a+2]+w*v[c+5];
          const s=1/sqrt(x*x+y*y+z*z||1);
          v[c+3]=x*s;v[c+4]=y*s;v[c+5]=z*s;
          const r=1/(b[a+3]+w);
          v[c+6]=(b[a+4]+w*v[c+6])*r;v[c+8]=(b[a+5]+w*v[c+8])*r;
          v[c+10]=(b[a+6]+w*v[c+10])*r;v[c+11]=(b[a+7]+w*v[c+11])*r;
        }
      }
    }
  }

  const vertex=`
    precision highp float;
    attribute vec3 position, normal;
    attribute vec4 material;
    attribute vec3 shadow;
    uniform vec3 view;
    varying vec3 N;
    varying vec4 pigment;
    varying vec3 cavity;
    void main(){
      N=normal; pigment=material; cavity=shadow;
      gl_Position=vec4((position.xy-vec2(0.,view.x))/view.y,-.26*position.z,1.);
      gl_PointSize=shadow.y*view.z;
    }`;

  const fragment=`
    precision highp float;
    uniform vec3 milk, jam, deep;
    uniform vec2 kind;
    varying vec3 N;
    varying vec4 pigment;
    varying vec3 cavity;
    vec3 spectrum(float t){
      vec3 c=mix(vec3(1.,.20,.48),vec3(1.,.53,.16),smoothstep(.08,.24,t));
      c=mix(c,vec3(1.,.90,.18),smoothstep(.21,.38,t));
      c=mix(c,vec3(.36,.94,.51),smoothstep(.35,.50,t));
      c=mix(c,vec3(.13,.83,1.),smoothstep(.48,.63,t));
      c=mix(c,vec3(.31,.42,1.),smoothstep(.60,.76,t));
      return mix(c,vec3(.83,.26,.98),smoothstep(.73,.93,t));
    }
    float card(vec2 p,vec2 size,float feather){
      vec2 q=p/size;
      q*=q;
      return 1.-smoothstep(1.-feather,1.+feather,dot(q,q));
    }
    float spot(vec3 n,vec3 dir,float power){
      return pow(max(0.,dot(n,normalize(dir))),power);
    }
    void main(){
      if(cavity.x<-.5){
        vec2 q=2.*gl_PointCoord-1.;
        float r=length(q);
        float shine=1.-smoothstep(.11,.48,length(q+vec2(.32,.39)));
        float crescent=smoothstep(.43,.82,r)*smoothstep(.04,.75,q.y+.5*q.x);
        float dark=.10+.24*smoothstep(.54,.84,r);
        float a=max(shine,.86*crescent);
        float opacity=(-cavity.x-1.)*(1.-smoothstep(.75,1.,r))*mix(dark,.88,a);
        gl_FragColor=vec4(mix(vec3(.32,.14,.25),vec3(1.,.99,.95),min(1.,a*1.55))*opacity,opacity);
        return;
      }
      vec3 n=normalize(N);
      float dye=clamp(pigment.x,0.,1.), press=pigment.y;
      float thick=1.-exp(-1.86*pigment.z);
      float inside=pigment.w,ao=cavity.x,shadow=cavity.y;
      float liquid=kind.x, rainbow=kind.y;
      float stripe=smoothstep(.305,.73,dye);
      // A second advected colour field warps the seams independently of
      // the broad syrup bands. No screen-space noise or animation clock.
      float swirl=cavity.z-.5;
      float strand=dye+.13*(inside-.5)+.62*swirl;
      float ribbon=1.-smoothstep(.006,.064,abs(.39-dye+.43*swirl));
      float vein=1.-smoothstep(.002,.040,abs(.61-strand));
      float seam=1.-smoothstep(.003,.066,abs(.57-strand));
      vec3 dyeColor=mix(jam,spectrum(dye),rainbow);
      vec3 dark=mix(deep,spectrum(.45*dye+.55*inside),rainbow);
      float tint=mix(.06+.70*stripe,.16+.84*stripe,liquid);
      vec3 base=mix(milk,dyeColor,mix(tint,.94,rainbow));
      base=mix(base,milk,.27*ribbon);
      base=mix(base,dark,(.095+.115*liquid)*seam);
      base=mix(base,vec3(1.,.97,.90),(.083+.13*liquid)*vein);
      // Absorption grows along a thick optical path. Syrup on the far side
      // remains faintly visible beneath the milky, more reflective surface.
      float absorb=(.06+.24*inside+.095*liquid)*thick;
      base=mix(base,dark,absorb);
      vec3 lightDir=normalize(vec3(-.49,.66,.55));
      float key=smoothstep(-.63,.98,dot(n,lightDir));
      float facing=clamp(n.z,0.,1.);
      float edge=1.-facing;
      float rim=edge*edge;
      float floorLight=max(0.,-n.y), cool=max(0.,n.x);
      vec3 diffuse=mix(vec3(.63,.425,.47),vec3(1.08,1.055,1.02),key);
      diffuse+=vec3(.08,.09,.11)*floorLight*floorLight+vec3(.01,.048,.12)*cool;
      vec3 col=base*diffuse;
      float transmit=(1.-thick)*(.46+.54*floorLight);
      col+=vec3(.23,.17,.094)*transmit+vec3(.023,.024,.042)*key;
      col+=vec3(.15,.18,.23)*cool*cool*rim;
      float lens=smoothstep(.58,.93,edge+.35*(1.-thick));
      col+=vec3(.18,.123,.06)*floorLight*floorLight*thick;
      col+=vec3(.53,.42,.245)*lens*(.18+floorLight);
      col*=1.-vec3(.21,.32,.30)*shadow-vec3(.28,.41,.35)*ao;
      col*=1.-.09*press;
      // Curved softbox and grazing strip reflections, plus two pin lights.
      // The entire reflection field follows the smoothed volume gradient.
      vec2 s=n.xy-vec2(-.36,.48);
      s=mat2(.8,-.6,.6,.8)*s;
      s.y+=.30*s.x*s.x;
      float window=.68*card(s,vec2(.238,.064),.96)
                  +.54*card(s+vec2(.028,.096),vec2(.126,.014),.98)
                  +.17*exp(-dot(s*s,vec2(12.,87.)));
      float halo=.21*spot(n,vec3(-.43,.58,.79),14.)+.14*spot(n,vec3(-.35,.46,.81),46.);
      vec2 strip=vec2(n.x-.72+.16*n.y+.13*n.y*n.y,n.y-.16);
      float rightLight=.69*card(strip,vec2(.041,.236),.98)+.35*exp(-dot(strip*strip,vec2(138.,13.)));
      float sparkle=1.25*spot(n,vec3(-.704,.216,.68),670.)+.86*spot(n,vec3(-.78,.18,.604),1150.);
      float rimLight=.44*spot(n,vec3(.82,.38,.42),45.)+.32*spot(n,vec3(-.26,-.87,.42),60.);
      float spec=(window+halo+.67*rightLight+sparkle+rimLight)
                 *smoothstep(.04,.34,facing)*(1.-.62*ao)*(1.-.36*shadow);
      col=mix(col,vec3(1.,.998,.972),min(1.,spec));
      col=mix(col,vec3(.95,.977,1.),rim*(.55+.18*cool)*(1.-.79*ao));
      float alpha=min(1.,.91+.09*thick+.06*spec+.05*rim);
      gl_FragColor=vec4(col*alpha,alpha);
    }`;

  function program(gl){
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    for(const [key,size,offset] of [['position',3,0],['normal',3,3],['material',4,6],['shadow',3,10]]){
      const a=gl.getAttribLocation(p,key);
      gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,size,gl.FLOAT,false,4*STRIDE,4*offset);
    }
    const u={};
    for(const k of ['view','kind','milk','jam','deep'])u[k]=gl.getUniformLocation(p,k);
    return u;
  }

  // Same triangles and depth test on devices without WebGL. Evaluate the
  // diffuse lighting per vertex, then the narrow reflections per fragment.
  const spectrum=[[255,53,120],[255,132,54],[255,234,58],[93,239,122],[42,211,253],[87,111,255],[209,76,255]];
  const fourth=x=>{x*=x;return x*x;};
  function software(size,gel,mesh){
    const {v,index:t,used,count}=mesh;
    const ctx=mesh.ctx??=document.createElement('canvas').getContext('2d');
    const canvas=ctx.canvas;
    if(!mesh.image||canvas.width!==size){
      canvas.width=canvas.height=size;
      mesh.image=ctx.createImageData(size,size);
      mesh.depth=floats(size*size);
    }
    const depth=mesh.depth,data=mesh.image.data;
    depth.fill(-Infinity);data.fill(0);
    if(!mesh.screen||mesh.screen.length<8*count)mesh.screen=floats(8*ceil(count*1.5));
    const p=mesh.screen, s=size/(2*gel.half), mid=(size-1)*.5;
    for(let i=0,j=0,k=0;i<count;i++,j+=STRIDE,k+=8){
      p[k]=mid+v[j]*s;p[k+1]=mid+(gel.cy-v[j+1])*s;p[k+2]=v[j+2];
      const x=p[k+3]=v[j+3],y=p[k+4]=v[j+4],z=v[j+5];
      const dye=clamp(v[j+6]), u=clamp((dye-.28)*2.1);
      const tint=gel.rainbow?.94:gel.liquid?.18+.8*u:.08+.66*u;
      const hue=dye*6, a=spectrum[floor(hue)],b=spectrum[ceil(hue)];
      const key=clamp((-.49*x+.66*y+.55*z+.63)/1.61);
      const shade=key*key*(3-2*key), edge=1-max(0,z), lower=max(0,-y);
      const thick=clamp(v[j+8]*.88), scatter=(1-thick)*(.46+.54*lower);
      const absorb=(.06+.24*v[j+9]+(gel.liquid?.10:0))*thick;
      const ambient=1-.29*v[j+10]-.23*v[j+11]-.09*v[j+7];
      const strand=dye+.13*(v[j+9]-.5)+.62*(v[j+12]-.5);
      const vein=clamp(1-Math.abs(.61-strand)*16)*(gel.liquid?.17:.08);
      for(let c=0;c<3;c++){
        const tone=gel.rainbow?a[c]+(b[c]-a[c])*(hue-floor(hue)):gel.jam[c];
        const base=(gel.milk[c]+tint*(tone-gel.milk[c]))*(1-vein)+250*vein;
        const color=base+absorb*((gel.rainbow?tone:gel.deep[c])-base);
        const light=(c===0?.63+.45*shade:c===1?.43+.63*shade:.47+.55*shade)
          +.10*lower*lower+.05*c*max(0,x);
        const bloom=(53-12*c)*(scatter+lower*lower*thick)+
          (114-29*c)*clamp((edge+.35*(1-thick)-.57)*2.8)*(.18+lower);
        const rim=edge*edge*(.55+.18*max(0,x))*(1-.79*v[j+10]);
        p[k+5+c]=(color*light+bloom)*ambient*(1-rim)+250*rim;
      }
    }
    for(let i=0;i<used;i+=3){
      const a=t[i]*8,b=t[i+1]*8,c=t[i+2]*8;
      const x=p[a],y=p[a+1],z=p[a+2];
      const left=max(0,ceil(min(x,p[b],p[c]))),right=min(size-1,floor(max(x,p[b],p[c])));
      const top=max(0,ceil(min(y,p[b+1],p[c+1]))),bottom=min(size-1,floor(max(y,p[b+1],p[c+1])));
      const bx=p[b]-x,by=p[b+1]-y,cx=p[c]-x,cy=p[c+1]-y;
      const det=bx*cy-by*cx;
      if(!det)continue;
      const du=cy/det,dw=-by/det;
      for(let j=top;j<=bottom;j++){
        let u=((left-x)*cy-(j-y)*cx)/det,w=((j-y)*bx-(left-x)*by)/det;
        for(let q=j*size+left,end=j*size+right;q<=end;q++,u+=du,w+=dw){
          if(u<-.00001||w<-.00001||u+w>1.00001)continue;
          const r=1-u-w,d=r*z+u*p[b+2]+w*p[c+2];
          if(d<=depth[q])continue;
          depth[q]=d;
          const nx=r*p[a+3]+u*p[b+3]+w*p[c+3],ny=r*p[a+4]+u*p[b+4]+w*p[c+4];
          const sx=.8*nx+.6*ny,sy=.8*ny-.6*nx-.6+.30*sx*sx;
          const area=fourth(sx/.23)+fourth(sy/.059);
          const strip=fourth((nx-.72+.16*ny+.13*ny*ny)/.04)+fourth((ny-.16)/.24);
          const pin=1+181*((nx+.704)**2+(ny-.216)**2);
          const spec=clamp(.93/(1+area*area)+.67/(1+strip*strip)+1.28/fourth(pin)+.31/(1+13*(sx*sx+sy*sy)));
          for(let ch=0;ch<3;ch++){
            const v=r*p[a+5+ch]+u*p[b+5+ch]+w*p[c+5+ch];
            data[4*q+ch]=v+spec*(255-v);
          }
          data[4*q+3]=252;
        }
      }
    }
    ctx.putImageData(mesh.image,0,0);
    if(mesh.bubbles){
      ctx.save();
      for(let i=count;i<count+mesh.bubbles;i++){
        const a=i*STRIDE,x=mid+v[a]*s,y=mid+(gel.cy-v[a+1])*s,r=v[a+11]*s*.44;
        if(v[a+2]<depth[floor(x)+floor(y)*size])continue;
        ctx.globalAlpha=clamp(-v[a+10]-1);
        ctx.lineWidth=r*.26;
        ctx.strokeStyle='rgba(96,37,49,.24)';
        ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.stroke();
        ctx.fillStyle='rgba(255,253,241,.83)';
        ctx.beginPath();ctx.arc(x-r*.38,y-r*.4,r*.32,0,2*Math.PI);ctx.fill();
        ctx.strokeStyle='rgba(255,253,241,.70)';
        ctx.beginPath();ctx.arc(x,y,r,.22,1.88);ctx.stroke();
      }
      ctx.restore();
    }
    return canvas;
  }

  return class GelSkin{
    constructor(){
      this.mesh=new Volume();
      const canvas=document.createElement('canvas');
      const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});
      if(!gl)return;
      const init=()=>{
        try{this.u=program(gl);this.gl=gl;}
        catch(e){console.warn('GelSkin',e);this.gl=null;}
      };
      init();
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.gl=null;});
      canvas.addEventListener('webglcontextrestored',init);
    }
    render(size,gel){
      const {mesh,gl,u}=this;
      if(gel.beads.length)mesh.build(gel);
      else mesh.count=mesh.used=mesh.bubbles=0;
      if(!gl||gl.isContextLost())return software(size,gel,mesh);
      const c=gl.canvas;
      if(c.width!==size)c.width=c.height=size;
      gl.viewport(0,0,size,size);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(u.view,gel.cy,gel.half,size/(2*gel.half));
      gl.uniform2f(u.kind,+gel.liquid,+gel.rainbow);
      for(const k of ['milk','jam','deep']){
        const rgb=gel[k];
        gl.uniform3f(u[k],rgb[0]/255,rgb[1]/255,rgb[2]/255);
      }
      gl.bufferData(gl.ARRAY_BUFFER,mesh.v.subarray(0,(mesh.count+mesh.bubbles)*STRIDE),gl.DYNAMIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.index.subarray(0,mesh.used),gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES,mesh.used,gl.UNSIGNED_SHORT,0);
      if(mesh.bubbles){
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.drawArrays(gl.POINTS,mesh.count,mesh.bubbles);
        gl.depthMask(true);gl.disable(gl.BLEND);
      }
      return c;
    }
  };
})();
