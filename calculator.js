'use strict';
window.CalculatorToy=(()=>{
  const rows=['789÷','456×','123−','C0=+'];
  const labels='0123456789+−×÷=C';
  const cream='#fff2c8',ink='#402951';
  // Round-ended strokes at a fixed baseline keep the raised caps and
  // loose keys legible even when a device has no matching font installed.
  const glyphs=[
    'M0 -4.9 C-4.4 -4.9 -4.4 4.9 0 4.9 C4.4 4.9 4.4 -4.9 0 -4.9 Z',
    'M-2.33 -2.56 L.44 -4.9 V4.85 M-2.13 4.85 H2.75',
    'M-3.09 -2.38 C-2.34 -6.48 3.83 -5.42 3 -1.71 Q2.83 -.16 .48 1.73 L-3.26 4.8 H3.26',
    'M-2.96 -3.52 C.47 -6.86 5.73 -3.63 1.32 -.52 L-.2 -.08 C4.82 -.27 3.92 7.53 -3.02 3.93',
    'M1.67 4.87 V-4.9 H.9 L-3.72 1.53 H3.65',
    'M2.6 -4.86 H-2.48 L-2.92 -.55 C5.08 -3.18 4.93 7.65 -2.88 4.14',
    'M1.35 -4.9 C-4.9 -.55 -4.01 5.1 .21 4.9 C4.92 4.9 4 .02 .59 -.48 Q-1.37 -.74 -2.78 .94',
    'M-3.13 -4.81 H3.14 L-1.26 4.9',
    'M0 0 C-5.19 -.84 -2.71 -5 0 -4.9 C3.33 -4.99 4.51 -.86 0 0 C5.33 1 3.6 5 0 4.9 C-3.53 4.98 -5.34 .92 0 0 Z',
    'M-1.35 4.9 C4.9 .55 4.01 -5.1 -.21 -4.9 C-4.92 -4.9 -4 -.02 -.59 .48 Q1.37 .74 2.78 -.94'
  ];
  const controls={
    '÷':'M-3.7 0H3.7 M0 -3.68v.05 M0 3.64v.05',
    '×':'M-3.09 -3.09L3.09 3.09 M-3.09 3.09L3.09 -3.09',
    '−':'M-3.7 0H3.7',
    '+':'M-3.7 0H3.7 M0 -3.7V3.7',
    '=':'M-3.6 -2H3.6M-3.6 2H3.6',
    'C':'M3 -3.8C.38 -6.18 -4.02 -4.23 -3.88 .09C-3.98 4.72 .38 6.06 3.18 3.76'
  };
  const paths={};
  function drawKey(ctx,value,x,y,height,color){
    const path=paths[value]??=new Path2D(glyphs[value]??controls[value]);
    ctx.save();ctx.translate(x,y);ctx.scale(height/12,height/12);
    ctx.lineJoin=ctx.lineCap='round';
    ctx.lineWidth=2.24;
    ctx.strokeStyle=color??(glyphs[value]?ink:'#fffcf1');
    ctx.stroke(path);
    ctx.restore();
  }
  function eachKey(fn){
    rows.forEach((row,i)=>Array.from(row).forEach((key,j)=>{
      fn(key,(j-1.5)*.34,.465-i*.29);
    }));
  }

  const segments=[
    [-.045,-.092,.045,-.092],[.054,-.079,.054,-.012],[.054,.012,.054,.079],
    [-.045,.092,.045,.092],[-.054,.012,-.054,.079],[-.054,-.079,-.054,-.012],
    [-.045,0,.045,0]
  ];
  const masks=[63,6,91,79,102,109,125,7,127,111];
  function display(ctx,oval,path,expression){
    const sequence=expression?.startsWith('readout')?expression.slice(7).slice(-6):'123';
    ctx.save();ctx.translate(0,-.813);
    const film=ctx.createLinearGradient(0,-.166,0,.166);
    film.addColorStop(0,'#a6d1b4');film.addColorStop(.28,'#d1ffc8');film.addColorStop(1,'#aeeeb0');
    ctx.fillStyle=film;ctx.fillRect(-.65,-.163,1.30,.326);
    path('M-.16 -.162L-.35 .162H-.244L-.054 -.162ZM-.015 -.162L-.205 .162H-.159L.031 -.162Z','#fffde547');
    // Seven-segment glass with a left-hand status face.
    ctx.save();ctx.transform(1,0,-.072,1,0,0);
    for(let i=0;i<6;i++){
      const x=.538-.154*i;
      const label=sequence[sequence.length-i-1];
      const bits=masks[label]||0;
      segments.forEach(([x0,y0,x1,y1],k)=>{
        ctx.strokeStyle=(bits&(1<<k))?'#234b48':'#26595a16';
        ctx.lineWidth=.028;ctx.beginPath();
        ctx.moveTo(x+x0,y0);ctx.lineTo(x+x1,y1);ctx.stroke();
      });
      if(controls[label])drawKey(ctx,label,x,0,.152,'#234b48');
    }
    ctx.restore();
    for(const s of [-1,1]){
      const x=-.459+.068*s;
      oval(x,-.019,.019,.027,'#273743');
      oval(x-.005,-.03,.006,.007,'white');
      oval(-.459+.096*s,.024,.032,.016,'#ff8590');
    }
    path('M-.499 .024Q-.46 .086 -.419 .024','#273743',.015);
    ctx.restore();
  }

  return {
    name:'计算器',detachable:'keys',shell:'#42dfc8',tint:'#bfffea',chip:'#ffc96f',
    core:'#ffdf9e',sound:'toy',zoom:1,lift:0,coat:[.83,.78,.52],drawKey,
    build(p){
      // Mint case with a slim joining band and strawberry-pink inner ears.
      p(0,.322,-.061,.778,.9,.193,'#1db6ad',{power:.293,detail:32});
      p(0,.322,-.009,.788,.91,.033,'#167b89',{power:.305,detail:22});
      p(0,.322,.053,.789,.91,.17,this.shell,{power:.306,detail:38});
      for(const s of [-1,1]){
        p(.548*s,1.144,-.009,.154,.206,.125,this.shell,
          {taper:.568,rzAngle:-.34*s,power:.84,detail:20});
        p(.567*s,1.187,.078,.087,.116,.054,'#ff8898',
          {taper:.49,rzAngle:-.34*s,power:.8,detail:14});
      }
      p(0,.815,.202,.701,.202,.068,'#148a8d',{power:.32,detail:26});
      p(0,.815,.238,.687,.187,.042,'#41525f',{power:.33,detail:24});
      p(0,.815,.267,.654,.164,.027,'#ceffca',{body:true,power:.374,detail:24});
      for(const s of [-1,0,1]){
        p(.09*s,1.115,.20,.021,.046,.018,'#2cb6ae',{rzAngle:-s*.38,detail:9});
      }
      // Each key has a recessed socket and a short rubber switch stem.
      // Keep the printed legend on the removable cap, never in the socket.
      eachKey((key,x,y)=>{
        const digit=!!glyphs[key];
        p(x,y,.223,.155,.134,.036,'#176375',{power:.445,detail:14,
          relief:(u,v,z)=>-.026*Math.max(0,1-u**4-v**4)**1.45*z});
        p(x,y,.241,.053,.045,.031,'#4499a5',{power:.63,detail:9});
        const color=digit?cream:key==='C'?'#ff6d77':key==='='?'#ffac16':'#9273fd';
        p(x,y,.326,.144,.12,.094,color,{power:.488,body:true,detail:18,
          socket:labels.indexOf(key),legend:key,
          relief:(u,v,z)=>-.006*Math.max(0,1-u*u-v*v)**2*z});
      });
      // Back cover, paw emblem and battery latch, visible on a full turn.
      for(const s of [-1,1])for(const t of [-1,1]){
        p(.611*s,.312+.726*t,-.239,.034,.034,.013,'#13777b',{detail:10});
        p(.611*s,.312+.726*t,-.247,.024,.024,.01,'#81dcca',{detail:9});
      }
      p(0,.627,-.251,.178,.117,.033,'#aef7d6',{power:.69,taper:.36,detail:19});
      for(const s of [-1,0,1])p(.137*s,.837-.041*s*s,-.252,.054,.071,.036,'#aef7d6',{rzAngle:-.42*s,detail:13});
      p(0,-.101,-.246,.499,.249,.029,'#12878b',{power:.27,detail:22});
      p(0,-.101,-.26,.479,.23,.03,'#30c2b2',{power:.235,detail:22});
      p(0,.103,-.292,.103,.033,.019,'#1c898b',{power:.39,detail:10});
      for(let j=0;j<3;j++)p(0,-.10+.049*j,-.289,.15,.013,.011,'#72ddd0',{power:.47,detail:9});
    },
    paint(ctx,oval,path,expression){
      eachKey((key,x,y)=>drawKey(ctx,key,x,-y,.148));
      display(ctx,oval,path,expression);
    }
  };
})();
