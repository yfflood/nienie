'use strict';
// A turned maple board. The grain is cached in material coordinates, so a
// change in pixel density or in the camera scale never changes the wood.
window.PastryBoard=(()=>{
  const pi=Math.PI;
  let wood;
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
  function paint(canvas,size,zoom,lift,floor,limit){
    canvas.width=canvas.height=size;
    const c=canvas.getContext('2d'),unit=size*zoom/2.68;
    const rx=limit*.99,ry=.19;
    c.imageSmoothingQuality='high';
    c.translate(size*.5,size*.5+(.24-lift-floor-.015)*unit);
    c.scale(rx*unit,ry*unit);
    const ellipse=(x,y,w,h,color)=>{
      c.beginPath();c.ellipse(x,y,w,h,0,0,2*pi);
      c.fillStyle=color;c.fill();
    };
    const grad=(axis,stops)=>{
      const g=c.createLinearGradient(...axis);
      for(const [t,color] of stops)g.addColorStop(t,color);
      return g;
    };
    wood??=maple();
    // Soft grounding penumbra, disappearing before the front of the stage.
    c.save();c.translate(.016,.63);c.scale(.99,1.04);
    const shadow=c.createRadialGradient(0,0,.67,0,0,1);
    shadow.addColorStop(0,'#6d4b535f');shadow.addColorStop(.62,'#5b587131');shadow.addColorStop(1,'#53597c00');
    ellipse(0,0,1,1,shadow);c.restore();
    // The front half of the turned profile. Every band includes the wall
    // up to the next bevel, so no vertical seam can show at a grazing angle.
    const side=(r,y,paint)=>{
      c.beginPath();c.arc(0,0,r,pi,2*pi);
      c.arc(0,y,r,0,pi);c.closePath();
      c.fillStyle=paint;c.fill();
    };
    const across=[-1,0,1,0];
    side(.976,.46,grad(across,[[0,'#dc8546'],[.38,'#b96238'],[.89,'#a85433'],[1,'#c48056']]));
    side(.992,.394,grad(across,[[0,'#ffb860'],[.32,'#e08c46'],[.83,'#b66035'],[1,'#dc915d']]));
    side(1,.30,grad(across,[[0,'#e89750'],[.13,'#ffcd85'],[.32,'#ffb96b'],[.7,'#e48543'],[.93,'#d3733e'],[1,'#ffc582']]));
    c.save();c.clip();
    // The curved roll-off catches a long reflection above the vertical wall.
    const roll=c.createRadialGradient(0,.265,.68,0,.16,1.14);
    roll.addColorStop(0,'#fff5bb00');roll.addColorStop(.48,'#fff6c2e5');
    roll.addColorStop(.63,'#ffdf9c9e');roll.addColorStop(.77,'#ffe3b500');roll.addColorStop(1,'#934b2538');
    c.fillStyle=roll;c.fillRect(-1,-1,2,2.4);
    c.globalCompositeOperation='multiply';c.globalAlpha=.46;
    c.drawImage(wood,-1,.08,2,1.4);c.restore();
    // Beveled shoulder with a warm key from upper left and a cool rim.
    ellipse(0,.042,.997,.997,grad(across,[[0,'#ffe099'],[.23,'#ffffdb'],[.63,'#ffdd99'],[.89,'#f8ba6f'],[1,'#fff1c5']]));
    ellipse(0,0,.975,.975,'#fff0c1');
    c.save();c.clip();
    c.drawImage(wood,-1,-1,2,2);
    c.fillStyle=grad([-1,-.55,1,.8],[[0,'#fffde2a3'],[.26,'#fffcd844'],[.66,'#ef9b4422'],[1,'#cf67343d']]);
    c.fillRect(-1,-1,2,2);c.restore();
    // A shallow groove cut into the top follows the same foreshortening.
    for(const [y,color,width] of [[.014,'#fff9d8c9',.018],[-.012,'#be62294a',.013]]){
      c.beginPath();c.arc(0,y,.907,0,pi*2);
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    }
  }
  return {paint};
})();
