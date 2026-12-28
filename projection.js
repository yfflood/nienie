'use strict';

// Orthographic visibility in the same coordinates as the filling texture.
// Rasterize both sides of the actual mesh so overlaps and holes survive turns.
window.ToyProjection = (() => {
  const N=256, SCALE=N/2.5, CY=.24, STRIDE=11;
  const {abs,min,max,ceil,floor}=Math;
  function pixel(x,y){
    const i=floor((x+1.25)*SCALE), j=floor((1.6-y)*SCALE);
    return i>=0&&i<N&&j>=0&&j<N?j*N+i:-1;
  }
  function buffers(mesh){
    return {
      screen:new Float32Array(3*mesh.vertices.length/STRIDE),
      depth:new Float32Array(N*N),
      back:new Float32Array(N*N),
      triangle:new Uint32Array(N*N)
    };
  }
  function smooth(a,b,t){
    t=min(1,max(0,(t-a)/(b-a)));
    return t*t*(3-2*t);
  }
  function panel(x,y,rough){
    const xx=x*x, yy=y*y;
    return 1-smooth(1-rough,1+rough,xx*xx+yy*yy);
  }
  function layer(size){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    return canvas.getContext('2d');
  }

  class ToyProjection {
    constructor(mesh){
      this.mesh=mesh;
      this.view=new Float32Array(9);
      Object.assign(this,buffers(mesh));
      this.setView([1,0,0, 0,1,0, 0,0,1]);
    }

    setView(matrix){
      this.view.set(matrix);
      this.raster(this,1.25,1.6);
      // Approximate the contact patch from the lower silhouette. Low rows
      // contribute more so the shadow follows a change in supporting foot.
      let foot=0,area=0,sum=0,second=0;
      for(let j=N-1;j>=0;j-=3){
        if(foot&&foot-j>94)break;
        const weight=foot?Math.exp((j-foot)/24):1;
        for(let i=0;i<N;i+=3){
          if(this.depth[j*N+i]===-Infinity)continue;
          if(!foot)foot=j;
          const x=(i+.5)/SCALE-1.25;
          area+=weight;sum+=weight*x;second+=weight*x*x;
        }
      }
      const x=sum/(area||1);
      this.contact={x,low:1.6-(foot+.5)/SCALE,span:.17+1.81*Math.sqrt(max(0,second/(area||1)-x*x))};
      return this;
    }

    raster(frame,half,topY){
      const {vertices:v,indices:t,solid=t.length}=this.mesh;
      const {screen:p,depth,back,triangle}=frame;
      const m=this.view, scale=N/(2*half);
      frame.cropped=false;
      depth.fill(-Infinity);
      back.fill(Infinity);
      // Integer raster coordinates below denote texel centres.
      for(let k=0,j=0;k<v.length;k+=STRIDE,j+=3){
        const x=v[k], y=v[k+1]-CY, z=v[k+2];
        p[j]=(half+m[0]*x+m[3]*y+m[6]*z)*scale-.5;
        p[j+1]=(topY-CY-m[1]*x-m[4]*y-m[7]*z)*scale-.5;
        p[j+2]=m[2]*x+m[5]*y+m[8]*z;
        if(p[j]<0||p[j]>=N||p[j+1]<0||p[j+1]>=N)frame.cropped=true;
      }
      for(let k=0;k<solid;k+=3){
        const a=3*t[k], b=3*t[k+1], c=3*t[k+2];
        const x=p[a], y=p[a+1], z=p[a+2];
        const x1=p[b], x2=p[c], y1=p[b+1], y2=p[c+1];
        const left=max(0,ceil(min(x,x1,x2))), right=min(N-1,floor(max(x,x1,x2)));
        if(left>right)continue;
        const top=max(0,ceil(min(y,y1,y2))), bottom=min(N-1,floor(max(y,y1,y2)));
        if(top>bottom)continue;
        const bx=x1-x, by=y1-y, cx=x2-x, cy=y2-y;
        const det=bx*cy-by*cx;
        if(abs(det)<1e-10)continue;
        const du=cy/det, dv=-by/det, bz=p[b+2]-z, cz=p[c+2]-z;
        for(let j=top;j<=bottom;j++){
          let u=((left-x)*cy-(j-y)*cx)/det, w=((j-y)*bx-(left-x)*by)/det;
          for(let q=j*N+left,end=j*N+right;q<=end;q++,u+=du,w+=dv){
            if(u<-.000001||w<-.000001||u+w>1.000001)continue;
            const d=z+bz*u+cz*w;
            if(d>depth[q]){depth[q]=d;triangle[q]=k;}
            if(d<back[q])back[q]=d;
          }
        }
      }
    }

    hit(x,y){
      return this.depth[pixel(x,y)]>-Infinity;
    }

    locate(x,y){
      const z=this.depth[pixel(x,y)];
      if(!(z>-Infinity))return null;
      const m=this.view, dy=y-CY;
      return {x:m[0]*x+m[1]*dy+m[2]*z,
              y:m[3]*x+m[4]*dy+m[5]*z+CY,
              z:m[6]*x+m[7]*dy+m[8]*z};
    }

    project({x,y,z}){
      const m=this.view, dy=y-CY;
      return {x:m[0]*x+m[3]*dy+m[6]*z,
              y:m[1]*x+m[4]*dy+m[7]*z+CY,
              z:m[2]*x+m[5]*dy+m[8]*z};
    }

    // Canvas-only devices use the same mesh, normal field, face decals and
    // baked occlusion. Only the nearest triangle at each texel needs shading.
    fallback(ctx,id,expression='smile'){
      const size=ctx.canvas.width;
      const surface=this.surface??=layer(N);
      const image=this.image??=surface.createImageData(N,N);
      if(this.faceId!==id||this.expression!==expression){
        const face=layer(512);
        Mochi.paintFace(face,id,expression);
        this.paint=face.getImageData(0,0,512,512).data;
        this.faceId=id;this.expression=expression;
      }
      // The interaction map is offset upwards. A long ear or beak turning
      // under the body can need the extra margin of the renderer viewport.
      let frame=this, half=1.25, topY=1.6;
      if(this.cropped){
        frame=this.full??=buffers(this.mesh);
        half=1.34;
        topY=CY+half;
        this.raster(frame,half,topY);
      }
      const {screen:p,depth,triangle}=frame;
      const {vertices:v,indices:t}=this.mesh;
      const m=this.view, out=image.data, paint=this.paint;
      const f=Mochi.flavors[id];
      const [shine,rough,scatter]=f.coat??(f.sound==='fruit'?[.94,.67,.83]:
        f.sound==='wafer'?[.58,.99,.62]:f.sound==='toy'?[.84,.78,.43]:[.87,.77,.73]);
      for(let q=0;q<N*N;q++){
        const dst=4*q;
        if(depth[q]===-Infinity){out[dst+3]=0;continue;}
        const k=triangle[q], i=t[k], j=t[k+1], h=t[k+2];
        const x=p[3*i], y=p[3*i+1], dx=q%N-x, dy=floor(q/N)-y;
        const bx=p[3*j]-x, by=p[3*j+1]-y, cx=p[3*h]-x, cy=p[3*h+1]-y;
        const det=bx*cy-by*cx, B=(dx*cy-dy*cx)/det, C=(dy*bx-dx*by)/det, A=1-B-C;
        const a=i*STRIDE, b=j*STRIDE, c=h*STRIDE;
        const u=A*v[a+3]+B*v[b+3]+C*v[c+3], w=A*v[a+4]+B*v[b+4]+C*v[c+4],
              l=A*v[a+5]+B*v[b+5]+C*v[c+5], inv=1/Math.sqrt(u*u+w*w+l*l||1);
        const nx=(m[0]*u+m[3]*w+m[6]*l)*inv, ny=(m[1]*u+m[4]*w+m[7]*l)*inv,
              nz=(m[2]*u+m[5]*w+m[8]*l)*inv;
        const tag=A*v[a+9]+B*v[b+9]+C*v[c+9];
        const ao=tag>4?tag-4:tag>1.5?tag-2:abs(tag);
        const sun=A*v[a+10]+B*v[b+10]+C*v[c+10];
        // The print belongs to the model, so it turns out of sight with it.
        let r=v[a+6], g=v[a+7], blue=v[a+8], decal=0;
        if(tag<0){
          const mx=A*v[a]+B*v[b]+C*v[c], mz=A*v[a+2]+B*v[b+2]+C*v[c+2];
          const side=f.sidePrint, onSide=side&&mx<side[3];
          const tx=onSide?mx*side[0]+mz*side[1]+side[2]:mx;
          const px=floor(256*(1+tx));
          const py=floor(256*(1-A*v[a+1]-B*v[b+1]-C*v[c+1]));
          if((onSide||f.wrapPrint||mz>=0)&&px>=0&&px<512&&py>=0&&py<512){
            const d=(512*py+px)*4;
            decal=paint[d+3]/255;
            r+=decal*(paint[d]/255-r);
            g+=decal*(paint[d+1]/255-g);
            blue+=decal*(paint[d+2]/255-blue);
          }
        }
        // Wrapped key, table bounce and two reflected studio panels.
        const milk=smooth(.54,.98,min(r,g,blue)), value=.27*r+.6*g+.13*blue;
        const key=smooth(-.53,1,-.505*nx+.686*ny+.524*nz);
        const bounce=max(0,-ny), floorLight=bounce*bounce;
        const sky=max(0,nx), side=sky**4, edge=1-max(0,nz);
        const ambient=(.38+.62*key)*(.52+.48*value);
        const warm=scatter*(tag<0||tag>1.5?1:.54)*(1-milk)*(.08+.17*edge)*(.32+.68*bounce)*value;
        const lr=(.62+.44*key+.018*sky+.19*floorLight)*(1-.151*milk)*(.75+.25*sun);
        const lg=(.52+.50*key+.055*sky+.17*floorLight)*(1-.138*milk)*(.67+.33*sun);
        const lb=(.62+.352*key+.091*sky+.17*floorLight)*(1-.113*milk)*(.69+.31*sun);
        const fill=milk*(1-key);
        r=(r*lr+warm+.078*ambient+.095*fill+.08*side)*(.58+.42*ao);
        g=(g*lg+.53*warm+.084*ambient+.084*fill+.14*side)*(.44+.56*ao);
        blue=(blue*lb+.29*warm+.113*ambient+.079*fill+.19*side)*(.46+.54*ao);
        const gloss=shine*ao*(.36+.64*sun)*(1-.87*decal*(1-smooth(.13,.44,value)));
        const sx=.8*(nx+.41)+.6*(ny-.54), sy=.8*(ny-.54)-.6*(nx+.41);
        const card=.74*panel(sx/.174,sy/.069,rough)+.46*panel((sx+.018)/.106,(sy+.1)/.014,rough+.25);
        const strip=panel((nx-.797+.11*ny)/.046,(ny-.27)/.207,rough+.12);
        const bloom=max(0,-.397*nx+.565*ny+.723*nz);
        const spec=min(1,gloss*(card+.61*strip+.34*bloom**18+.25*bloom**69)*smooth(.04,.41,nz));
        const rim=(.19+.38*gloss)*edge*edge*ao, scale=(1-rim)*(1-spec)*(1-.049*milk*key);
        out[dst]=255*(r*scale+spec*(1-rim)+.95*rim);
        out[dst+1]=255*(g*scale+.997*spec*(1-rim)+.971*rim);
        out[dst+2]=255*(blue*scale+.982*spec*(1-rim)+rim);
        out[dst+3]=255;
      }
      surface.putImageData(image,0,0);
      ctx.clearRect(0,0,size,size);
      const unit=size/2.68;
      ctx.drawImage(surface.canvas,size/2-half*unit,size/2-(topY-CY)*unit,2*half*unit,2*half*unit);
    }
  }
  return ToyProjection;
})();
