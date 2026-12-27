'use strict';
// A small, orthographic soft-body renderer. No external textures or engine needed.
window.SugarToy = (() => {
  const {shapes, paintFace, flavors, rgb} = Mochi;
  const vertex = `
    precision highp float;
    attribute vec3 position, normal;
    attribute vec4 color;
    uniform vec4 touch1, touch2, stretch, pose, pullA, pullB, ribbon;
    uniform float soft, honking;
    varying vec3 vPoint, vNormal;
    varying vec4 vColor;
    vec3 dent(vec3 p, vec4 touch) {
      vec2 d = p.xy-touch.xy;
      float influence = exp(-dot(d,d)*touch.w);
      float w = influence * touch.z;
      return vec3(d * (-.46*w), -.32*w);
    }
    // Drag material near the contact with the finger, leaving the far side
    // anchored. The tail narrows perpendicular to the direction of tension.
    vec3 tug(vec3 p,vec4 grip){
      float l=length(grip.zw);
      if(l<.001)return vec3(0.);
      vec2 axis=grip.zw/l, side=vec2(-axis.y,axis.x);
      vec2 d=p.xy-grip.xy;
      float u=dot(d,axis), v=dot(d,side);
      float weight=exp(-2.12*v*v-u*u*(u<0.?2.44:.87));
      return vec3(grip.zw*.97-side*v*min(.44,.46*l),-.29*l*p.z)*weight;
    }
    float limitAxis(float v,float edge,float room){
      float excess=max(0.,abs(v)-edge);
      return sign(v)*(min(abs(v),edge)+room*excess/(room+excess));
    }
    vec3 deform(vec3 p) {
      // Pull a short bridge of filling out over the still-solid shell. Its
      // neck thins as the distance between the two rounded ends increases.
      float span=length(ribbon.zw);
      if(span>.001){
        vec2 dir=ribbon.zw/span, side=vec2(-dir.y,dir.x);
        float u=p.x;
        float size=smoothstep(.005,.175,span);
        float neck=.173/(1.+1.16*span);
        float r=size*mix(neck,.35-.10*u,u*u);
        vec2 center=ribbon.xy+dir*((u+.999)*.5*span+u*size*.173);
        center.y-=.092*span*(1.-u*u);
        return vec3(center+side*r*p.y,1.30+r*p.z+.03*(1.-u*u));
      }
      if(color.w>4.){
        vec2 d=p.xy-vec2(-.388,.624);
        float theta=.316*honking;
        p.xy=vec2(-.388,.624)+mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*d;
      }
      vec3 q=p+dent(p,touch1)+dent(p,touch2);
      float weight = .20 + .80 * smoothstep(-.9,.56,p.y);
      vec2 h=vec2(cos(stretch.w),sin(stretch.w));
      vec2 t=vec2(-h.y,h.x);
      q.xy+=stretch.z*(t*dot(t,p.xy)*.36-h*dot(h,p.xy))*.87;
      q.xy+=stretch.xy*weight;
      q.x*=1.+.22*pose.x;
      q.y-=pose.x*(.24*(q.y+.74));
      q.z*=1.+pose.x*.16;
      if(soft>.5){
        q+=tug(p,pullA)+tug(p,pullB);
        q.x=limitAxis(q.x,1.04,.222);
        q.y=.24+limitAxis(q.y-.24,1.11,.153);
      }
      return q;
    }
    void main() {
      vec3 p = deform(position);
      vec3 a=normalize(cross(normal,abs(normal.y)>.85?vec3(1.,0.,0.):vec3(0.,1.,0.)));
      vec3 b=cross(normal,a);
      vNormal=normalize(cross(deform(position+.004*a)-p,deform(position+.004*b)-p));
      vPoint=length(ribbon.zw)>.001?vec3(position.xy*vec2(.48,.18)+vec2(0.,.55),1.):position;
      vColor=color;
      if(color.w>4.)vColor.w-=4.;
      gl_Position=vec4((p.xy-vec2(0.,.24)+pose.yz)*pose.w/1.34,-p.z*.48,1.);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 vPoint, vNormal;
    varying vec4 vColor;
    uniform vec3 centerTint;
    uniform sampler2D face, cracks, sprinkles;
    uniform float damage, printed;
    uniform vec4 ribbon;
    float lobe(vec3 n, vec3 light, float falloff) {
      return pow(max(0.,dot(n,normalize(light))),falloff);
    }
    void main() {
      vec3 N=normalize(vNormal);
      vec2 st=(vPoint.xy+vec2(1.25,.9))*.4;
      vec3 chip = texture2D(cracks,st).rgb*damage;
      if(length(ribbon.zw)>.001)chip=vec3(1.,0.,0.);
      vec4 paint=texture2D(face,.5+.5*vPoint.xy);
      float body=1.-step(0.,vColor.w);
      float ao=abs(vColor.w);
      float mainMat=body+(1.-body)*step(1.5,vColor.w);
      ao=ao>1.5?ao-2.:ao;
      vec3 base = vColor.rgb;
      vec4 sugar = texture2D(sprinkles,st);
      vec3 center = mix(centerTint,sugar.rgb,sugar.a);
      base=mix(base,center,chip.r*mix(.13,1.,mainMat));
      float tilt=dot(N,normalize(vec3(-.47,.7,.56)));
      float rim = pow(1.-max(0.,N.z),2.);
      float front = smoothstep(-.8,.95,tilt);
      vec3 tint = vec3(1.,.44,.36);
      vec3 col = base*mix(vec3(.86,.60,.66),vec3(1.02,1.,1.),front);
      col=mix(col,base*vec3(.96,.74,.86),.40*max(0.,-N.y));
      col+=pow(max(0.,-N.y-.31),2.)*vec3(.38,.47,.42);
      col=mix(col,vec3(1.,.91,.93),(.14+.13*mainMat)*front*front);
      col+=.068*lobe(N,vec3(-.17,.5,1.),3.);
      col+=vec3(.18,.24,.28)*lobe(N,vec3(1.,.35,.3),5.);
      col=mix(col,vec3(1.,.91,.84),.44*rim);
      col*=mix(vec3(.74,.49,.49),vec3(1.),ao);
      // The face is a decal under the clear glaze.
      float decal = paint.a * body * step(0.,vPoint.z) * (1.-printed*chip.r);
      col=mix(col,paint.rgb*(.78+.22*front),decal);
      float gloss=(.11+.89*(1.-chip.r))*ao*(1.-.94*decal);
      // Wide studio lights and narrow glints on the hard candy.
      float shine=.44*lobe(N, vec3(-.59,.84,.85),17.);
      shine+=.63*lobe(N,vec3(-.63,.88,.82),124.);
      shine+=.17*lobe(N,vec3(-.8,.38,.53),163.);
      shine+=.43*lobe(N,vec3(.96,.41,.55),104.);
      shine+=.18*lobe(N,vec3(-.47,-.82,.51),91.);
      float glint=dot(N,normalize(vec3(-.58,.86,.86)));
      shine+=.74*smoothstep(.993,.996,glint);
      shine+=.8*smoothstep(.9981,.9993,dot(N,normalize(vec3(-.82,.66,.75))));
      shine+=.47*smoothstep(.996,.999,dot(N,normalize(vec3(.8,.55,.59))));
      col=mix(col,vec3(1.,1.,.99),min(shine*gloss,1.));
      col+=vec3(.13,.12,.13)*gloss*pow(1.-max(0.,N.z),1.5);
      col*=1.-chip.g*vec3(.34,.61,.55);
      col=mix(col,vec3(1.,.97,.91),chip.b*.96);
      // Fine sugar grain, anchored to the material.
      vec3 noise=fract(floor(st.xyx*1021.)*.1031);
      noise+=dot(noise,noise.yzx+33.33);
      float grain=fract((noise.x+noise.y)*noise.z);
      col+=(grain-.5)*(.023+chip.r*.053)*(1.-decal);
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
  const meshes = [];
  function buildMesh(id) {
    if(meshes[id])return meshes[id];
    const parts = shapes(id), verts=[], indices=[];
    for(const m of parts) {
      m.rot=[m.rxAngle,m.ryAngle,m.rzAngle].flatMap(v=>[sin(v),cos(v)]);
      m.basis = [[1,0,0],[0,1,0],[0,0,1]].map(v=>rotate(v,m.rot));
      m.dims=[m.rx,m.ry,m.rz];
    }
    // A static local occlusion estimate gives the ears and paws contact shadows.
    function visibility(p,part) {
      let vis=1;
      for(const m of parts) {
        if(m===part||m.ry<.04||m.ring) continue;
        let x=p[0]-m.x,y=p[1]-m.y,z=p[2]-m.z;
        if(x*x+y*y+z*z>m.rr)continue;
        const [u,v,w]=m.basis;
        let a=(x*u[0]+y*u[1]+z*u[2])/m.rx;
        let b=(x*v[0]+y*v[1]+z*v[2])/m.ry;
        let c=(x*w[0]+y*w[1]+z*w[2])/m.rz;
        const t=max(.25,1-m.taper*b);
        const diff=(Math.sqrt((a*a+c*c)/(t*t)+b*b)-1)*m.short;
        vis*=1-(part.body ? .49 : .30)*Math.exp(-max(0,diff)*m.falloff);
      }
      return max(.13,vis);
    }
    for(const m of parts){
      m.short=min(...m.dims);
      m.falloff=4.5/min(.25,m.short*1.51);
      m.rr=(max(...m.dims)*1.8)**2;
    }
    for(const m of parts) {
      const offset=verts.length/10;
      const rows=m.detail??(m.body?68:m.ry<.085?10:m.ry<.24?20:26), cols=rows*2;
      const color=rgb(m.color);
      const sameMat = m.core||m.color===parts[0].color;
      const sp=x=>Math.sign(x)*pow(abs(x),m.power);
      function point(u,v) {
        if(m.ring) {
          const [a,b,c]=rotate([(m.ring+m.rx*cos(v))*cos(u),(m.ring+m.ry*cos(v))*sin(u),m.rz*sin(v)],m.rot);
          return [m.x+a,m.y+b,m.z+c];
        }
        const y=sp(sin(v)), h=sp(cos(v))*(1-y*m.taper);
        const [a,b,c]=rotate([m.rx*h*sp(sin(u)),m.ry*y,m.rz*h*sp(cos(u))],m.rot);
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
        const vis=visibility(p,m);
        verts.push(...p,...n,...color,m.body?-vis:((m.jaw?4:sameMat?2:0)+vis));
        if(i<rows) {
          const l=offset+i*cols+j, r=offset+i*cols+(j+1)%cols;
          indices.push(l,r,l+cols,r,r+cols,l+cols);
        }
      }
    }
    if(verts.length/10>65535) throw new Error('Mesh too large');
    const vertices=new Float32Array(verts);
    // A projected hit map follows the same silhouette as the mesh.
    const size=160, map=new Uint8Array(size*size);
    for(let i=0;i<indices.length;i+=3) {
      const a=indices[i]*10,b=indices[i+1]*10,c=indices[i+2]*10;
      let x0=verts[a], x1=verts[b],x2=verts[c],y0=verts[a+1],y1=verts[b+1],y2=verts[c+1];
      for(let y=Math.floor((min(y0,y1,y2)+.90)*64);y<=(max(y0,y1,y2)+.90)*64;y++)
        map.fill(1,size*y+Math.floor((min(x0,x1,x2)+1.25)*64),size*y+1+Math.floor((max(x0,x1,x2)+1.25)*64));
    }
    function inside(x,y) {
      return abs(x)<1.25&&map[Math.floor((y+.90)*64)*size+Math.floor((x+1.25)*64)]===1;
    }
    return meshes[id]={vertices,indices:new Uint16Array(indices),inside};
  }

  function surface(size) {
    const c=document.createElement('canvas');c.width=c.height=size;return c.getContext('2d');
  }
  function confetti() {
    const s=surface(512);
    const colors=['#ff718a','#ffbc36','#3dcba2','#b182f7','#fff'];
    for(let j=0;j<180;j++) {
      const x=Math.random()*512,y=Math.random()*512;
      if(Math.abs(x-256)<134&&Math.abs(y-335)<44)continue;
      s.save();s.translate(x,y);s.rotate(Math.random()*PI);
      s.fillStyle=colors[j%5];
      s.beginPath();s.ellipse(0,0,2.2,2.2+j%6,0,0,PI*2);s.fill();s.restore();
    }
    return s.canvas;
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
    for(const key of ['face','cracks','sprinkles','centerTint','touch1','touch2','pose','stretch','damage','printed','pullA','pullB','ribbon','soft','honking'])
      un[key]=gl.getUniformLocation(prog,key);
    const tex=[];
    function upload(i,img) {
      gl.activeTexture(gl.TEXTURE0+i);
      if(!tex[i]) {
        tex[i]=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,tex[i]);
        for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.uniform1i(un[['face','cracks','sprinkles'][i]],i);
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    }
    const face=surface(768);
    upload(1,surface(1).canvas);upload(2,confetti());
    const attrs=[['position',3,0],['normal',3,12],['color',4,24]].map(([name,num,offset])=>
      [gl.getAttribLocation(prog,name),num,offset]);
    function bind(buffers) {
      gl.bindBuffer(gl.ARRAY_BUFFER,buffers[0]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[1]);
      for(const [idx,num,offset] of attrs){
        gl.enableVertexAttribArray(idx);
        gl.vertexAttribPointer(idx,num,gl.FLOAT,false,40,offset);
      }
    }
    const mainBuffers=[gl.createBuffer(),gl.createBuffer()];
    const extraBuffers=[gl.createBuffer(),gl.createBuffer()];
    const sphere=[], strips=[];
    for(let i=0;i<=48;i++)for(let j=0;j<32;j++){
      const u=(i/48-.5)*PI, v=j*PI/16;
      const p=[sin(u),cos(u)*cos(v),cos(u)*sin(v)];
      sphere.push(...p,...p,1,1,1,3);
      if(i<48){
        const a=i*32+j,b=i*32+(j+1)%32;
        strips.push(a,b,a+32,b,b+32,a+32);
      }
    }
    bind(extraBuffers);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sphere),gl.STATIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(strips),gl.STATIC_DRAW);
    bind(mainBuffers);
    let model, id, lastFace, lastMask;
    function choose(n) {
      model=buildMesh(n);id=n;lastFace=lastMask=null;
      gl.bufferData(gl.ARRAY_BUFFER,model.vertices,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,model.indices,gl.STATIC_DRAW);
      gl.uniform3fv(un.centerTint,rgb(flavors[n].core));
      gl.uniform1f(un.printed,flavors[n].build&&!flavors[n].keepPaint?1:0);
      return model.inside;
    }
    const zero=[0,0,0,0];
    function draw({expression='smile',mask=null,version=0,pose=[0,0,0,1],stretch=zero,one=zero,two=zero,grips=[zero,zero],soft=false,honking=0}={}) {
      if(lastFace!==expression) {
        paintFace(face,id,expression);upload(0,face.canvas);lastFace=expression;
      }
      if(mask && version!==lastMask) {upload(1,mask);lastMask=version;}
      gl.uniform1f(un.damage,mask?1:0);
      gl.uniform4fv(un.pose,pose);gl.uniform4fv(un.stretch,stretch);
      gl.uniform4fv(un.touch1,one);gl.uniform4fv(un.touch2,two);
      gl.uniform4fv(un.pullA,grips[0]);gl.uniform4fv(un.pullB,grips[1]);
      gl.uniform4fv(un.ribbon,zero);gl.uniform1f(un.soft,soft?1:0);
      gl.uniform1f(un.honking,honking);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES,model.indices.length,gl.UNSIGNED_SHORT,0);
      if(!soft&&grips.some(g=>hypot(g[2],g[3])>.012)) {
        bind(extraBuffers);
        for(const g of grips)if(hypot(g[2],g[3])>.012){
          const startX=g[0]*(1+.22*pose[0]),startY=g[1]-.24*(g[1]+.74)*pose[0];
          gl.uniform4f(un.ribbon,startX,startY,g[2],g[3]);
          gl.drawElements(gl.TRIANGLES,strips.length,gl.UNSIGNED_SHORT,0);
        }
        bind(mainBuffers);
      }
    }
    return {choose,draw};
  }
  return {create,buildMesh};
})();
