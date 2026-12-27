'use strict';
// Thin convex wax chips. The two caps and every fractured edge rotate as
// one prism, so a chip still has a visible cross section when edge-on.
window.WaxShard=(()=>{
  const tones=new Map();
  function ramp(hex){
    if(tones.has(hex))return tones.get(hex);
    const c=parseInt(hex.slice(1),16);
    const shades=Array.from({length:25},(_,i)=>{
      const light=.46+.036*i;
      const channel=(v,w)=>Math.round(light<1?v*light:v+(w-v)*(light-1)*2.6);
      return 'rgb('+channel(c>>16,255)+','+channel(c>>8&255,252)+','+channel(c&255,235)+')';
    });
    tones.set(hex,shades);
    return shades;
  }
  function make(p){
    const n=Math.random()<.55?4:5,vertices=[];
    const aspect=.64+Math.random()*.4,offset=Math.random()*Math.PI;
    // Sampling a single ellipse in angular order keeps the hull convex.
    for(let i=0;i<n;i++){
      const a=offset+2*Math.PI*(i+.55*Math.random())/n;
      vertices.push({x:Math.cos(a)*1.09,y:Math.sin(a)*aspect});
    }
    for(let i=0;i<n;i++){
      const a=vertices[i],b=vertices[(i+1)%n];
      const x=b.y-a.y,y=a.x-b.x,inv=1/Math.hypot(x,y);
      a.nx=x*inv;a.ny=y*inv;
    }
    p.flake={vertices,face:ramp(p.color),side:ramp(p.edge),
      half:.105+.072*Math.random(),tilt:1.1*Math.random()-.55,
      tumble:(Math.random()<.5?1:-1)*(6+5*Math.random())};
    return p;
  }
  function draw(ctx,p){
    const {vertices:v,face,side,half,tilt,tumble}=p.flake;
    const roll=p.r+p.spin*p.t,turn=tilt+tumble*p.t;
    const c=Math.cos(roll),s=Math.sin(roll),u=Math.cos(turn),w=Math.sin(turn);
    // Inverse roll puts the stationary upper-left softbox in chip space.
    const lx=-.48*c-.64*s,ly=.48*s-.64*c;
    const front=u>=0?1:-1,shift=front*half*w;
    const light=front*(w*lx+.6*u);
    let best=-2,edge=0;
    ctx.rotate(roll);ctx.lineJoin='round';
    for(let i=0;i<v.length;i++){
      const a=v[i],b=v[(i+1)%v.length],nz=-w*a.nx;
      const dot=a.nx*u*lx+a.ny*ly+.6*nz;
      if(dot>best){best=dot;edge=i;}
      if(nz<=0)continue;
      ctx.fillStyle=side[Math.max(0,Math.round(4+9*dot))];
      ctx.beginPath();
      ctx.moveTo(u*a.x-shift,a.y);ctx.lineTo(u*b.x-shift,b.y);
      ctx.lineTo(u*b.x+shift,b.y);ctx.lineTo(u*a.x+shift,a.y);
      ctx.closePath();ctx.fill();
    }
    if(Math.abs(u)<.035)return;
    const spec=Math.pow(Math.max(0,(light+Math.abs(u))*.559),22);
    ctx.fillStyle=face[Math.min(24,Math.round(10+5*light+9*spec))];
    ctx.beginPath();ctx.moveTo(u*v[0].x+shift,v[0].y);
    for(let i=1;i<v.length;i++)ctx.lineTo(u*v[i].x+shift,v[i].y);
    ctx.closePath();ctx.fill();
    // Catch light on the bevel facing the key, never a full cartoon outline.
    const a=v[edge],b=v[(edge+1)%v.length];
    ctx.strokeStyle='#fff9dfda';ctx.lineWidth=.145*Math.abs(u)*(.45+.55*best);
    ctx.beginPath();ctx.moveTo(u*a.x+shift,a.y);ctx.lineTo(u*b.x+shift,b.y);ctx.stroke();
  }
  return {make,draw};
})();
