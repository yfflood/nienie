'use strict';
// The seeds and positions below belong to the material particles. When a
// fold covers them they disappear behind the new surface, then reappear
// in the same place when the dough is unfolded.
window.Toppings=(()=>{
  const clamp=x=>Math.max(0,Math.min(1,x));
  const fraction=x=>x-Math.floor(x);
  const palette=[
    ['#ffc7c8','#ff4a72','#9c1745'],['#c9fff5','#11d2b8','#066b8d'],
    ['#f6dcff','#ac70ff','#5f30ab'],['#fffcbf','#ffc71a','#df631a'],
    ['#ccfaff','#4bb5ff','#2753b5'],['#ffe6f5','#ff86cf','#ad387a']
  ];
  const atlas=[];
  function particle(i){
    if(atlas[i])return atlas[i];
    const tile=document.createElement('canvas');
    tile.width=tile.height=64;
    const c=tile.getContext('2d');
    c.translate(32,32);c.scale(20,20);
    const circle=(x,y,r,fill)=>{
      c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill();
    };
    const polygon=(points,color)=>{
      c.beginPath();
      for(const [x,y] of points)c.lineTo(x,y);
      c.closePath();c.fillStyle=color;c.fill();
    };
    if(i>=7){
      // Iridescent foil has two planes that catch different colours.
      const hue=['#8efffd','#ffc2ef','#ffe680','#ccafff'][i-7];
      polygon([[-1,.08],[-.2,-.66],[1,-.14],[.12,.69]],'#82508b89');
      polygon([[-1,0],[-.2,-.66],[1,-.14]],'#fffef0');
      polygon([[-1,0],[1,-.14],[.12,.56]],hue);
    }else{
      const shadow=c.createRadialGradient(.18,.24,.55,.18,.24,1.32);
      shadow.addColorStop(0,'#571c399e');shadow.addColorStop(1,'#55213700');
      circle(.18,.24,1.32,shadow);
      const [top,middle,bottom]=i?palette[i-1]:['#ffffff','#fffaeb','#a48fad'];
      const pearl=c.createRadialGradient(-.41,-.45,.08,-.17,-.23,1.21);
      for(const [stop,color] of [[0,'#ffffff'],[.18,top],[.51,middle],[.86,bottom],[1,top]])
        pearl.addColorStop(stop,color);
      if(i)circle(0,0,.95,pearl);
      else{
        polygon([[-1,.03],[-.73,-.74],[.1,-1],[.8,-.68],[.99,.12],[.52,.86],[-.35,.95],[-.88,.47]],pearl);
        polygon([[-.73,-.74],[.12,-.99],[-.17,-.03],[-1,.03]],'#ffffffbe');
        polygon([[.8,-.68],[.99,.12],[.52,.86],[.43,.19]],'#bcdbff99');
        polygon([[-.88,.47],[-.17,-.03],[.52,.86],[-.35,.95]],'#ffeec688');
      }
      circle(-.36,-.44,.205,'white');circle(.01,-.65,.085,'#ffffffd9');
      c.beginPath();c.arc(-.01,0,.73,.63,1.33);c.lineWidth=.105;c.strokeStyle='#fff8ef85';c.stroke();
    }
    return atlas[i]=tile;
  }
  // A small front depth field is shared by the sequential canvas draws.
  // Splat the cap of each particle to hide the underside and internal layers.
  const stride=96,front=new Float32Array(stride*stride);
  function draw(ctx,g){
    const mix=window.Mix;
    if(!mix||!(mix.salt||mix.glitter||mix.beads)||!g?.beads?.length)return;
    const unit=ctx.canvas.width/(g.half*2),grid=stride/(g.half*2);
    const gap=g.gap||.087,range=gap*grid,inv=1/(range*range);
    front.fill(-Infinity);
    for(const b of g.beads){
      const p=b.space??b;
      const x=stride/2+p.x*grid,y=stride/2+(p.y-g.cy)*grid,z=p.z??0;
      const left=Math.max(0,Math.ceil(x-range)),right=Math.min(stride-1,Math.floor(x+range));
      const first=Math.max(0,Math.ceil(y-range)),last=Math.min(stride-1,Math.floor(y+range));
      for(let j=first;j<=last;j++){
        const cap=1-(j-y)**2*inv;
        for(let i=left,k=j*stride+i;i<=right;i++,k++){
          const w=cap-(i-x)**2*inv;
          if(w>0)front[k]=Math.max(front[k],z+gap*w);
        }
      }
    }
    const small=g.ball?clamp(1.13-g.ball.r*1.45):0;
    const density=(g.ball?.62:1)*(1-.83*small),size=1+1.69*small;
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    ctx.translate(ctx.canvas.width/2,ctx.canvas.height/2);
    for(const b of g.beads){
      const p=b.space??b,s=b.seed;
      const k=Math.round(stride/2+p.x*grid)+stride*Math.round(stride/2+(p.y-g.cy)*grid);
      const depth=front[k]-(p.z??0);
      const alpha=clamp((1.69-depth/gap)*1.65);
      if(!(alpha>.01))continue;
      const x=p.x*unit,y=(g.cy-p.y)*unit;
      const seed=fraction(173.183*s);
      const scale=unit*size*(.64+.56*seed);
      const n=fraction(41.97*s);
      if(mix.glitter&&fraction(23.34*s)<.92*density){
        const phase=s*537+p.x*8+p.y*4+(p.z??0)*11;
        const shine=Math.pow(Math.max(0,Math.cos(phase)),16);
        const r=scale*(.012+.012*shine);
        ctx.save();ctx.translate(x+.013*unit,y-.012*unit);
        ctx.rotate(phase*.34);ctx.globalAlpha=alpha*(.68+.31*shine);
        ctx.drawImage(particle(7+Math.floor(4*n)),-1.6*r,-1.6*r,3.2*r,3.2*r);
        if(shine>.44){
          ctx.globalAlpha=shine*alpha;ctx.fillStyle='#fffff9';
          ctx.beginPath();ctx.moveTo(0,-2.48*r);
          for(let j=0;j<4;j++){
            ctx.quadraticCurveTo(.18*r,-.21*r,2.48*r,0);ctx.rotate(Math.PI/2);
          }
          ctx.fill();
        }
        ctx.restore();
      }
      const salt=mix.salt&&n<.28*density;
      const bead=mix.beads&&n>1-.205*density;
      if(salt||bead){
        const r=scale*(salt?.028:.038);
        ctx.globalAlpha=alpha*(salt?.94:.98);
        const i=salt?0:1+Math.floor(fraction(s*59.3)*palette.length);
        ctx.drawImage(particle(i),x-1.6*r,y-1.6*r,3.2*r,3.2*r);
      }
    }
    ctx.restore();
  }
  return {draw};
})();
