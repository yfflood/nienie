'use strict';
// A small, orthographic soft-body renderer. No external textures or engine needed.
window.SugarToy = (() => {
  const {shapes, paintFace, flavors, rgb} = Mochi;
  const vertex = `
    precision highp float;
    attribute vec3 position, normal;
    attribute vec4 color;
    attribute float exposure;
    uniform vec4 touch1, touch2, stretch, pose;
    uniform vec2 tilt;
    uniform mat3 view;
    uniform float honking;
    varying vec3 vPoint, vNormal;
    varying vec2 vWaxPoint;
    varying vec4 vColor;
    varying float sun;
    // Rotations about the middle of the filling keep the fingers registered
    // with the pressure map even when the surface tilts in front of it.
    vec3 turn(vec3 p){
      p=view*(p-vec3(0.,.24,0.))+vec3(0.,.24,0.);
      vec2 c=sqrt(1.-tilt*tilt);
      p.xz=mat2(c.x,-tilt.x,tilt.x,c.x)*p.xz;
      p.y-=.24;
      p.yz=mat2(c.y,-tilt.y,tilt.y,c.y)*p.yz;
      p.y+=.24;
      return p;
    }
    vec3 dent(vec3 p, vec4 touch) {
      vec2 d = p.xy-touch.xy;
      float influence = exp(-dot(d,d)*touch.w);
      float w = influence * touch.z;
      return vec3(d * (-.46*w), -.32*w);
    }
    vec3 press(vec3 p) {
      if(color.w>4.){
        vec2 d=p.xy-vec2(-.388,.624);
        float theta=.316*honking;
        p.xy=vec2(-.388,.624)+mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*d;
      }
      p=turn(p);
      return p+dent(p,touch1)+dent(p,touch2);
    }
    vec3 deform(vec3 p) {
      vec3 q=press(p);
      float weight = .20 + .80 * smoothstep(-.9,.56,p.y);
      vec2 h=vec2(cos(stretch.w),sin(stretch.w));
      vec2 t=vec2(-h.y,h.x);
      q.xy+=stretch.z*(t*dot(t,q.xy)*.36-h*dot(h,q.xy))*.87;
      q.xy+=stretch.xy*weight;
      q.x*=1.+.22*pose.x;
      q.y-=pose.x*(.24*(q.y+.74));
      q.z*=1.+pose.x*.16;
      return q;
    }
    void main() {
      vec3 p = deform(position);
      vec3 a=normalize(cross(normal,abs(normal.y)>.85?vec3(1.,0.,0.):vec3(0.,1.,0.)));
      vec3 b=cross(normal,a);
      vNormal=normalize(cross(deform(position+.004*a)-p,deform(position+.004*b)-p));
      vPoint=position;
      vWaxPoint=press(position).xy;
      vColor=color;
      sun=exposure;
      if(color.w>4.)vColor.w-=4.;
      gl_Position=vec4((p.xy-vec2(0.,.24)+pose.yz)*pose.w/1.34,-p.z*.48,1.);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 vPoint, vNormal;
    varying vec2 vWaxPoint;
    varying vec4 vColor;
    varying float sun;
    uniform vec3 centerTint, waxTint;
    uniform vec3 coat;
    uniform sampler2D face, cracks;
    uniform float damage, printed, film, wrapPrint;
    uniform vec4 sidePrint;
    float lobe(vec3 n, vec3 light, float falloff) {
      return pow(max(0.,dot(n,normalize(light))),falloff);
    }
    // Rounded rectangular studio panels reflected in the glaze. Their shapes
    // follow the normal even in a small indentation or along a curved rim.
    float panel(vec2 p,vec2 size,float edge){
      vec2 s=p/size;
      s*=s;
      return 1.-smoothstep(1.-edge,1.+edge,dot(s,s));
    }
    void main() {
      vec3 N=normalize(vNormal);
      vec2 st=(vWaxPoint+vec2(1.25,.9))*.4;
      vec3 chip = texture2D(cracks,st).rgb*damage;
      // Clear every mesh part in a through-hole. The live material
      // supplies its own colour, lighting, inclusions and changing silhouette.
      if(chip.r>.83)discard;
      // Derive a bevel normal from the groove cross-section. The same
      // lighting as the surrounding curved wax reaches the exposed edge.
      if(damage>.5&&chip.g+chip.b>.018){
        vec2 du=vec2(1./768.,0.);
        vec2 grad=vec2(texture2D(cracks,st+du).g-texture2D(cracks,st-du).g,
                       texture2D(cracks,st+du.yx).g-texture2D(cracks,st-du.yx).g);
        N=normalize(N+vec3(grad*.59,0.));
      }
      if(film>.5){
        // Thin cellophane transmits the spheres underneath. Concentrate its
        // reflections at grazing angles and along folds near the tied neck.
        float edge=1.-clamp(N.z,0.,1.);
        float fold=sin(19.*vPoint.x/(1.15-vPoint.y)+vPoint.y*1.2);
        float fan=pow(abs(fold),12.)*smoothstep(.32,.82,vPoint.y);
        float crease=sin(29.*vPoint.y+sin(11.*vPoint.x)*2.2+vPoint.x*9.);
        N=normalize(N+vec3(.038*crease,.028*fold,0.));
        float glint=.60*lobe(N,vec3(-.87,.28,.54),68.)
          +.48*lobe(N,vec3(.81,.29,.47),84.)
          +.46*lobe(N,vec3(-.27,-.93,.43),96.)+.37*fan
          +.36*panel(vec2(N.x+.72,N.y-.09),vec2(.03,.35),.96)
          +.22*panel(vec2(N.x-.70,N.y+.04),vec2(.052,.34),.98);
        float alpha=clamp(.044+.69*edge*edge+glint+.58*chip.g+.70*chip.b,0.,.97);
        vec3 glass=mix(vColor.rgb,vec3(1.),min(1.,.29+glint+chip.b));
        glass*=1.-.58*chip.g;
        gl_FragColor=vec4(glass*alpha,alpha);
        return;
      }
      // Switch projection planes on the far cheek. Both eyes sample the
      // same live face texture, so their expressions change together.
      bool onSide=sidePrint.w!=0. && vPoint.x<sidePrint.w;
      vec2 uv=vPoint.xy;
      if(onSide)uv.x=dot(vec3(vPoint.xz,1.),sidePrint.xyz);
      vec4 paint=texture2D(face,.5+.5*uv);
      float body=1.-step(0.,vColor.w);
      float ao=abs(vColor.w);
      float mainMat=body+(1.-body)*step(1.5,vColor.w);
      ao=ao>1.5?ao-2.:ao;
      vec3 base = vColor.rgb;
      float peel1=smoothstep(.10,.28,chip.r), peel2=smoothstep(.46,.62,chip.r);
      vec3 wax1=mix(mix(base,waxTint,.46),vec3(1.,.74,.64),.34);
      vec3 wax2=mix(centerTint,vec3(1.,.58,.45),.51);
      base=mix(base,mix(wax1,wax2,peel2),peel1);
      // Prints sit under the clear coat and receive the same curved light.
      float decal = paint.a * body * (onSide?1.:max(wrapPrint,step(0.,vPoint.z))) * (1.-printed*peel1);
      base=mix(base,paint.rgb,decal);
      float milk=smoothstep(.54,.98,min(base.r,min(base.g,base.b)));
      float value=dot(base,vec3(.27,.6,.13));
      float f=clamp(1.-N.z,0.,1.);
      float rim=f*f;
      float key=dot(N,normalize(vec3(-.56,.76,.58)));
      float wrapped=smoothstep(-.53,1.,key);
      float scatter=coat.z*(.54+.46*mainMat);
      float bounce=max(0.,-N.y);
      // Warm wax transmission at the terminator, cool skylight from the
      // opposite side, and a pale bounce from the floor under the model.
      vec3 light=mix(vec3(.62,.52,.62),vec3(1.06,1.02,.972),wrapped);
      light+=vec3(.018,.055,.091)*max(0.,N.x);
      light+=vec3(.19,.17,.17)*bounce*bounce;
      light*=mix(vec3(1.),vec3(.849,.862,.887),milk);
      light*=mix(vec3(.75,.67,.69),vec3(1.),sun);
      vec3 col=base*light;
      col+=vec3(1.,.53,.29)*scatter*(1.-milk)*(.08+.17*f)*(.32+.68*bounce)*value;
      col+=vec3(.078,.084,.113)*(.38+.62*wrapped)*(.52+.48*value);
      col+=vec3(.095,.084,.079)*milk*(1.-wrapped);
      col+=vec3(.08,.14,.19)*pow(max(0.,N.x),4.);
      col*=mix(vec3(.58,.44,.46),vec3(1.),ao);
      col*=1.-milk*.049*wrapped;
      // Broad Gaussian bloom surrounds a sharper, broken-up reflection.
      float gloss=coat.x*(1.-.34*peel1-.31*peel2)*ao*(.36+.64*sun)
        *(1.-decal*(1.-smoothstep(.13,.44,value))*.87);
      float rough=coat.y+.28*peel1+.26*peel2;
      vec2 s=(N.xy-vec2(-.41,.54))-.035*vPoint.xy;
      s=mat2(.8,-.6,.6,.8)*s;
      float card=.74*panel(s,vec2(.174,.069),rough)
                +.46*panel(s+vec2(.018,.10),vec2(.106,.014),rough+.25);
      float shine=.34*lobe(N,vec3(-.45,.64,.82),18.)
                  +.25*lobe(N,vec3(-.54,.75,.86),69.);
      float strip=panel(vec2(N.x-.797+.11*N.y,N.y-.27),vec2(.046,.207),rough+.12);
      float edge=lobe(N,vec3(.97,.32,.44),33.);
      float glint=lobe(N,vec3(-.81,.39,.54),316.);
      float refl=(card+.61*strip+.66*glint+shine+.26*edge)*smoothstep(.04,.41,N.z);
      col=mix(col,vec3(1.,.997,.982),min(1.,gloss*refl));
      col+=gloss*vec3(.063,.075,.093)*(shine+.4*edge);
      col=mix(col,vec3(.95,.971,1.),(.19+.38*gloss)*rim*ao);
      col+=vec3(.22,.195,.154)*rim*scatter*bounce*ao;
      col*=1.-chip.g*vec3(.50,.62,.61);
      col=mix(col,vec3(1.,.978,.93),chip.b*(.49+.48*wrapped)*(1.-.42*chip.g));
      // Fine sugar grain, anchored to the material.
      vec3 noise=fract(floor(vPoint.xyz*768.)*.1031);
      noise+=dot(noise,noise.yzx+33.33);
      float grain=fract((noise.x+noise.y)*noise.z);
      col+=(grain-.5)*(.014+rough*.017+peel1*.035);
      gl_FragColor=vec4(col,1.);
    }`;

  const {sin, cos, abs, hypot, PI, min, max, pow} = Math;
  function rotate(v, m) {
    const [x,y,z]=v, [sa,ca,sb,cb,sc,cc]=m;
    const y1=y*ca-z*sa,z1=y*sa+z*ca;
    const x2=x*cb+z1*sb;
    return [x2*cc-y1*sc,x2*sc+y1*cc,z1*cb-x*sb];
  }
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const stride=11, meshes = [];
  function buildMesh(id,subset=null) {
    if(!subset&&meshes[id])return meshes[id];
    const parts = subset??shapes(id), verts=[], indices=[], sockets=[];
    let filmOffset;
    for(const m of parts) {
      m.rot=[m.rxAngle,m.ryAngle,m.rzAngle].flatMap(v=>[sin(v),cos(v)]);
      m.basis = [[1,0,0],[0,1,0],[0,0,1]].map(v=>rotate(v,m.rot));
      m.dims=[m.rx,m.ry,m.rz];
    }
    // Soft occlusion from neighbouring volumes, cached on the undeformed
    // mesh. Trace the key in each ellipsoid's frame and widen its penumbra
    // with distance, so attached pieces cast a soft shadow on the body.
    function visibility(p,part,n) {
      let vis=1, direct=1;
      for(const m of parts) {
        if(m===part||m.ry<.04||m.ring||m.film) continue;
        let x=p[0]-m.x,y=p[1]-m.y,z=p[2]-m.z;
        if(x*x+y*y+z*z>m.rr)continue;
        const [u,v,w]=m.basis;
        let a=(x*u[0]+y*u[1]+z*u[2])/m.rx;
        let b=(x*v[0]+y*v[1]+z*v[2])/m.ry;
        let c=(x*w[0]+y*w[1]+z*w[2])/m.rz;
        const t=max(.25,1-m.taper*b);
        const diff=(Math.sqrt((a*a+c*c)/(t*t)+b*b)-1)*m.short;
        vis*=1-(part.body ? .49 : .38)*Math.exp(-max(0,diff)*m.falloff);
        const distance=-(a*m.lx+b*m.ly+c*m.lz)*m.inv;
        if(distance<.001||distance>1.16)continue;
        a+=distance*m.lx;b+=distance*m.ly;c+=distance*m.lz;
        const taper=max(.3,1-m.taper*b);
        const clearance=(Math.sqrt((a*a+c*c)/(taper*taper)+b*b)-1)*m.short;
        const spread=.025+.32*distance;
        const coverage=min(1,max(0,.5-.5*clearance/spread));
        direct*=1-coverage*coverage*(3-2*coverage)*min(1,m.short/spread)*min(1,distance*16);
      }
      const facing=min(1,max(0,.55-.52*n[0]+.69*n[1]+.54*n[2]));
      return [max(.16,vis),1-(1-direct)*facing];
    }
    for(const m of parts){
      m.short=min(...m.dims);
      m.falloff=4.5/min(.25,m.short*1.51);
      m.rr=(max(...m.dims)*1.8+.29)**2;
      [m.lx,m.ly,m.lz]=m.basis.map(([x,y,z],i)=>(-.51*x+.69*y+.53*z)/m.dims[i]);
      m.inv=1/(m.lx*m.lx+m.ly*m.ly+m.lz*m.lz);
    }
    for(const m of parts) {
      const offset=verts.length/stride,first=indices.length;
      if(m.film&&filmOffset===undefined)filmOffset=indices.length;
      const rows=m.detail??(m.body?68:m.ry<.085?10:m.ry<.24?20:26), cols=rows*2;
      const color=rgb(m.color);
      const sameMat = m.core||m.color===parts[0].color;
      const sp=x=>Math.sign(x)*pow(abs(x),m.power);
      const radial=m.radialPower?x=>Math.sign(x)*pow(abs(x),m.radialPower):sp;
      function point(u,v) {
        if(m.ring) {
          const [a,b,c]=rotate([(m.ring+m.rx*cos(v))*cos(u),(m.ring+m.ry*cos(v))*sin(u),m.rz*sin(v)],m.rot);
          return [m.x+a,m.y+b,m.z+c];
        }
        const y=sp(sin(v)), h=sp(cos(v))*(1-y*m.taper);
        const x=h*radial(sin(u)),z=h*radial(cos(u));
        const relief=m.relief&&z>0?m.relief(x,y,z):0;
        const [a,b,c]=rotate([m.rx*x,m.ry*y,m.rz*z+relief],m.rot);
        return [m.x+a,m.y+b,m.z+c];
      }
      for(let i=0;i<=rows;i++)for(let j=0;j<cols;j++){
        const u=j/cols*PI*2, v=(i/rows-.5)*PI*(m.ring?2:1);
        const p=point(u,v);
        let n;
        if(!m.ring&&(i===0||i===rows)) n=m.basis[1].map(x=>i===0?-x:x);
        else {
          n=cross(sub(point(u+.001,v),point(u-.001,v)),sub(point(u,v+.001),point(u,v-.001)));
          const len=hypot(...n);n=n.map(x=>x/len);
        }
        const [vis,direct]=m.film?[1,1]:visibility(p,m,n);
        verts.push(...p,...n,...color,m.body?-vis:((m.jaw?4:sameMat?2:0)+vis),direct);
        if(i<rows) {
          const l=offset+i*cols+j, r=offset+i*cols+(j+1)%cols;
          indices.push(l,r,l+cols,r,r+cols,l+cols);
        }
      }
      if(m.socket!=null)sockets[m.socket]={part:m,first,count:indices.length-first};
    }
    if(verts.length/stride>65535) throw new Error('Mesh too large');
    const vertices=new Float32Array(verts);
    // A projected hit map follows the same silhouette as the mesh.
    const size=160, map=new Uint8Array(size*size);
    for(let i=0;i<indices.length;i+=3) {
      const a=indices[i]*stride,b=indices[i+1]*stride,c=indices[i+2]*stride;
      let x0=verts[a], x1=verts[b],x2=verts[c],y0=verts[a+1],y1=verts[b+1],y2=verts[c+1];
      for(let y=Math.floor((min(y0,y1,y2)+.90)*64);y<=(max(y0,y1,y2)+.90)*64;y++)
        map.fill(1,size*y+Math.floor((min(x0,x1,x2)+1.25)*64),size*y+1+Math.floor((max(x0,x1,x2)+1.25)*64));
    }
    function inside(x,y) {
      return abs(x)<1.25&&map[Math.floor((y+.90)*64)*size+Math.floor((x+1.25)*64)]===1;
    }
    const mesh={vertices,indices:new Uint16Array(indices),inside,sockets,solid:filmOffset??indices.length};
    if(!subset)meshes[id]=mesh;
    return mesh;
  }

  function surface(size) {
    const c=document.createElement('canvas');c.width=c.height=size;return c.getContext('2d');
  }
  function create(canvas) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:false});
    if(!gl)return null;
    const prog=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    const un = {};
    for(const key of ['face','cracks','centerTint','waxTint','touch1','touch2','pose','stretch','damage','printed','honking','film','coat','tilt','view','wrapPrint','sidePrint'])
      un[key]=gl.getUniformLocation(prog,key);
    const tex=[];
    function upload(i,img) {
      gl.activeTexture(gl.TEXTURE0+i);
      if(!tex[i]) {
        tex[i]=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,tex[i]);
        for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.uniform1i(un[['face','cracks'][i]],i);
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    }
    const face=surface(768);
    upload(1,surface(1).canvas);
    const attrs=[['position',3,0],['normal',3,12],['color',4,24],['exposure',1,40]].map(([name,num,offset])=>
      [gl.getAttribLocation(prog,name),num,offset]);
    function bind(buffers) {
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[1]);
      for(const [idx,num,offset] of attrs){
        gl.enableVertexAttribArray(idx);
        gl.vertexAttribPointer(idx,num,gl.FLOAT,false,stride*4,offset);
      }
    }
    const mainBuffers=[gl.createBuffer(),gl.createBuffer()];
    bind(mainBuffers);
    let model, id, lastFace, lastMask;
    function choose(n,subset=null) {
      model=buildMesh(n,subset);id=n;lastFace=lastMask=null;
      gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.indices,gl.STATIC_DRAW);
      gl.uniform3fv(un.centerTint,rgb(flavors[n].core));
      gl.uniform3fv(un.waxTint,rgb(flavors[n].chip));
      // Reflection strength, softbox diffusion and warm transmission.
      const f=flavors[n];
      const coat=f.coat??(f.sound==='fruit'?[.94,.67,.83]:
        f.sound==='wafer'?[.58,.99,.62]:f.sound==='toy'?[.84,.78,.43]:[.87,.77,.73]);
      gl.uniform3fv(un.coat,coat);
      gl.uniform1f(un.wrapPrint,f.wrapPrint?1:0);
      gl.uniform4fv(un.sidePrint,f.sidePrint??zero);
      gl.uniform1f(un.printed,flavors[n].build&&!flavors[n].keepPaint?1:0);
      return model.inside;
    }
    const zero=[0,0,0,0],front=[1,0,0,0,1,0,0,0,1];
    function draw({expression='smile',mask=null,version=0,pose=[0,0,0,1],stretch=zero,one=zero,two=zero,honking=0,tilt=[0,0],view=front}={}) {
      gl.uniformMatrix3fv(un.view,false,view);
      if(lastFace!==expression) {
        paintFace(face,id,expression);upload(0,face.canvas);lastFace=expression;
      }
      if(mask && version!==lastMask) {upload(1,mask);lastMask=version;}
      gl.uniform1f(un.damage,mask?1:0);
      gl.uniform4fv(un.pose,pose);gl.uniform4fv(un.stretch,stretch);
      gl.uniform4fv(un.touch1,one);gl.uniform4fv(un.touch2,two);
      gl.uniform1f(un.honking,honking);
      gl.uniform2fv(un.tilt,tilt);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(un.film,0);
      gl.drawElements(gl.TRIANGLES,model.solid,gl.UNSIGNED_SHORT,0);
      if(model.solid<model.indices.length){
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(un.film,1);
        gl.drawElements(gl.TRIANGLES,model.indices.length-model.solid,gl.UNSIGNED_SHORT,2*model.solid);
        gl.disable(gl.BLEND);
      }
    }
    // The instance's GPU indices and its hit mesh lose the same triangles.
    // The cached source mesh remains intact for the next fresh toy.
    function takeOut(mesh,slot){
      const {first,count}=mesh.sockets[slot];
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mainBuffers[1]);
      gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,first*2,mesh.indices.subarray(first,first+count));
    }
    return {choose,draw,takeOut};
  }
  return {create,buildMesh};
})();
