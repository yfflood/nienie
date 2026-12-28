'use strict';
// A turned maple board. The grain is cached in material coordinates, so a
// change in pixel density or in the camera scale never changes the wood.
window.PastryBoard=(()=>{
  const pi=Math.PI;
  let surfaces;
  const views=new WeakMap();
  function maple(){
    const canvas=document.createElement('canvas');
    const w=canvas.width=1024,h=canvas.height=288;
    const c=canvas.getContext('2d');
    let seed=3521;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.fillStyle='#ffdaa3';c.fillRect(0,0,w,h);
    // The latewood bands and pores turn together around two small burls.
    function line(x,y){
      const u=x/w,v=y/h;
      const d=(u-.23)**2+1.2*(v-.28)**2;
      const e=(u-.77)**2+1.1*(v-.59)**2;
      return y+h*(.11*u+.026*Math.sin(7*u+6*v)+.015*Math.sin(19*u+3*v)
        +.31*(v-.28)*Math.exp(-25*d)+.45*(v-.59)*Math.exp(-42*e));
    }
    for(let y=-h*.27;y<h*1.15;){
      const stride=5+rand()*21;
      c.beginPath();
      for(let x=-5;x<=w+6;x+=4)c.lineTo(x,line(x,y));
      for(let x=w+6;x>=-5;x-=4)c.lineTo(x,line(x,y+stride));
      c.closePath();
      c.fillStyle=rand()>.5?'#fff7d4':'#c86317';
      c.globalAlpha=.03+.10*rand();c.fill();
      c.globalAlpha=.08;c.lineWidth=1.25;c.strokeStyle='#ca6618';c.stroke();
      y+=stride;
    }
    for(let i=0;i<1170;i++){
      const a=rand()*1.4*w-w*.4,b=a+7+w*.47*rand()**3;
      const y=(rand()*1.45-.27)*h;
      c.beginPath();
      for(let x=a;x<=b;x+=5)c.lineTo(x,line(x,y)+rand()*.85);
      c.strokeStyle=rand()>.58?'#ac4d18':'#fffde8';
      c.lineWidth=.55+rand()*2.3;c.globalAlpha=.05+.19*rand();c.stroke();
    }
    return canvas;
  }
  // The lacquer, inlay and end grain are painted once in board space. The
  // camera only changes the rim profile and foreshortening, never the grain.
  function materials(){
    const wood=maple();
    const top=document.createElement('canvas');
    top.width=1024;top.height=384;
    const c=top.getContext('2d');
    c.setTransform(512,0,0,192,512,192);
    const grad=(axis,stops)=>{
      const g=c.createLinearGradient(...axis);
      for(const [t,color] of stops)g.addColorStop(t,color);
      return g;
    };
    c.save();c.beginPath();c.arc(0,0,.975,0,2*pi);c.clip();
    c.drawImage(wood,-1,-1,2,2);
    c.fillStyle=grad([-1,-.55,1,.8],[[0,'#fffde2a3'],[.26,'#fffcd844'],[.66,'#ef9b4422'],[1,'#cf67343d']]);
    c.fillRect(-1,-1,2,2);c.restore();
    // A shallow groove cut into the top follows the same foreshortening.
    for(const [y,color,width] of [[.014,'#fff9d8c9',.018],[-.012,'#be62294a',.013]]){
      c.beginPath();c.arc(0,y,.907,0,pi*2);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
    const across=[-1,0,1,0];
    const shadow=c.createRadialGradient(0,0,.67,0,0,1);
    shadow.addColorStop(0,'#6d4b535f');shadow.addColorStop(.62,'#5b587131');shadow.addColorStop(1,'#53597c00');
    // Tint the end grain here instead of compositing a multiply pass at
    // every camera angle. Only the front part of this texture is visible.
    const wall=document.createElement('canvas');
    wall.width=1024;wall.height=160;
    const side=wall.getContext('2d');
    side.setTransform(512,0,0,100,512,0);
    side.fillStyle=grad(across,[[0,'#e89750'],[.13,'#ffcd85'],[.32,'#ffb96b'],[.7,'#e48543'],[.93,'#d3733e'],[1,'#ffc582']]);
    side.fillRect(-1,0,2,1.6);
    side.globalCompositeOperation='multiply';side.globalAlpha=.46;
    side.drawImage(wood,-1,.08,2,1.4);
    return {top,wall,shadow,
      bottom:grad(across,[[0,'#dc8546'],[.38,'#b96238'],[.89,'#a85433'],[1,'#c48056']]),
      bevel:grad(across,[[0,'#ffb860'],[.32,'#e08c46'],[.83,'#b66035'],[1,'#dc915d']]),
      shoulder:grad(across,[[0,'#ffe099'],[.23,'#ffffdb'],[.63,'#ffdd99'],[.89,'#f8ba6f'],[1,'#fff1c5']])
    };
  }
  function paint(canvas,size,zoom,lift,floor,limit,depth=.19){
    const unit=size*zoom/2.68,cy=size*.5+(.24-lift-floor-.015)*unit;
    const rx=Math.min(limit*.99,1.34/zoom-.003);
    // Elliptical projection of a circular top. The wall is perpendicular
    // to that plane: its apparent thickness follows cos(camera elevation).
    const room=(size-cy)/unit;
    const ry=Math.min(.51,Math.max(.19,depth),(room-.12)/1.04);
    if(!(rx>.19&&ry>0))return;
    const last=views.get(canvas);
    if(canvas.width!==size||canvas.height!==size){
      canvas.width=canvas.height=size;
    }else if(last&&last.cy===cy&&last.rx===rx&&last.ry===ry&&last.unit===unit)return;
    const c=canvas.getContext('2d');
    if(last&&last.size===size)c.clearRect(0,last.start,size,last.end-last.start);
    else c.clearRect(0,0,size,size);
    views.set(canvas,{cy,rx,ry,unit,size,start:Math.floor(cy-ry*unit)-2,end:Math.ceil(cy+(1.04*ry+.12)*unit)+2});
    const mat=surfaces??=materials();
    const wall=.19/ry*Math.sqrt(Math.max(0,(rx*rx-ry*ry)/(rx*rx-.19*.19)));
    c.save();
    c.setTransform(rx*unit,0,0,ry*unit,size*.5,cy);
    c.imageSmoothingQuality='medium';
    c.save();c.translate(.016,.63*wall);c.scale(.99,1.04);
    c.beginPath();c.arc(0,0,1,0,2*pi);c.fillStyle=mat.shadow;c.fill();c.restore();
    const side=(r,y,color)=>{
      c.beginPath();c.arc(0,0,r,pi,2*pi);
      c.arc(0,y*wall,r,0,pi);c.closePath();
      c.fillStyle=color;c.fill();
    };
    side(.976,.46,mat.bottom);
    side(.992,.394,mat.bevel);
    side(1,.30,mat.bevel);
    c.save();c.clip();
    c.drawImage(mat.wall,-1,0,2,1.6);
    // Keep the shoulder highlight tangent to the rotating front bevel.
    const roll=c.createRadialGradient(0,.265*wall,1-.32*wall,0,.16*wall,1+.14*wall);
    roll.addColorStop(0,'#fff5bb00');roll.addColorStop(.48,'#fff6c2e5');
    roll.addColorStop(.63,'#ffdf9c9e');roll.addColorStop(.77,'#ffe3b500');roll.addColorStop(1,'#934b2538');
    c.fillStyle=roll;c.fillRect(-1,-1,2,2.4);c.restore();
    c.beginPath();c.arc(0,.042*wall,.997,0,2*pi);c.fillStyle=mat.shoulder;c.fill();
    c.drawImage(mat.top,-1,-1,2,2);
    c.restore();
  }
  // A top-down maple tray gives every detached piece a clear touch target.
  let topWood;
  function overhead(canvas,size){
    views.delete(canvas);
    if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
    const c=canvas.getContext('2d'),u=size/2.68;
    c.clearRect(0,0,size,size);
    c.save();c.translate(size/2,size/2);c.scale(u,u);
    const rect=(w,h,y,fill)=>{
      c.beginPath();c.roundRect(-w,-h+y,w*2,h*2,.172);
      c.fillStyle=fill;c.fill();
    };
    rect(1.087,1.024,.069,'#73392761');
    rect(1.088,1.024,.041,'#bd6d32');
    rect(1.093,1.024,.022,'#fcbd69');
    rect(1.093,1.024,0,'#ffedbd');
    rect(1.075,1.004,0,'#ffc271');
    rect(1.047,.977,.006,'#fff4d3');
    rect(1.038,.963,0,'#b47235');c.clip();
    topWood??=maple();
    c.drawImage(topWood,-1.04,-.965,2.08,1.93);
    const shade=c.createLinearGradient(0,-.967,0,.967);
    for(const [pos,color] of [[0,'#a6501ac4'],[.03,'#d2834c4b'],[.09,'#fff0bf31'],[.82,'#fff0bf11'],[1,'#bd6f3045']])
      shade.addColorStop(pos,color);
    c.fillStyle=shade;c.fillRect(-1.05,-.98,2.1,1.96);
    c.restore();
  }
  return {paint,overhead};
})();
