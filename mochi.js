'use strict';
// All model coordinates are in units of one mochi radius. +z faces the player.
window.Mochi = (() => {
  const tau = Math.PI * 2, dark = '#4b2429';
  const flavors = [
    {name:'草莓兔', shell:'#ff8eb0', core:'#fff1cd', chip:'#ff7095', tint:'#ffdeeb'},
    {name:'布丁猫', shell:'#ffc442', core:'#fff3cc', chip:'#ff9222', tint:'#fff1b5'},
    {name:'薄荷龙', shell:'#57e2bb', core:'#e1ffe0', chip:'#21c49b', tint:'#c9faeb'},
    {name:'葡萄熊', shell:'#bf9bfc', core:'#ffe2f2', chip:'#aa7aec', tint:'#eadbff'},
    {name:'可可狗', shell:'#e8a262', core:'#fff2d6', chip:'#b56239', tint:'#ffdfc9'},
    ...Produce,...Snacks,...Goods,...Sweets,...Ocean,...Bundles,...Planets,...Street,
    ...(window.CalculatorToy?[window.CalculatorToy]:[]),...(window.NewCollection||[])
  ];
  function shapes(i) {
    const {shell} = flavors[i], parts = [];
    function piece(x,y,z,rx,ry,rz,color, options={}) {
      parts.push({x,y,z,rx,ry,rz,color, rzAngle:0, rxAngle:0, ryAngle:0, taper:0, power:1, ...options});
    }
    if(flavors[i].build) {
      flavors[i].build(piece);
      return parts;
    }
    const bodyColor = i === 4 ? '#ffdcaa' : shell;
    piece(0,0,0,1,.779,.846,bodyColor,{taper:.107, power:.89, body:true});
    for(const k of [-1,1]) {
      if(i===0) {
        // Soft rabbit ears and the strawberry-pink recesses.
        piece(.402*k,.887,-.05,.204,.431,.186,shell,{rzAngle:-.194*k,power:.88});
        piece(.431*k,.969,.065,.121,.264,.079,'#fc648b',{rzAngle:-.194*k,power:.88});
      } else if(i===1) {
        piece(.63*k,.552,-.06,.274,.362,.222,shell,{rzAngle:-.57*k,taper:.483,power:.82});
        piece(.668*k,.61,.079,.153,.227,.104,'#ff8e72',{rzAngle:-.57*k,taper:.465,power:.8});
      } else if(i===2) {
        for(let j=0;j<2;++j) {
          const h = .31-j*.39;
          piece(k*(.896+.08*j),h,-.145,.143,.23,.15,'#36bd9c',{rzAngle:-k*(.98+j*.58),taper:.4});
        }
      } else if(i===3) {
        piece(.672*k,.568,-.01,.306,.302,.211,shell);
        piece(.674*k,.582,.098,.201,.2,.148,'#f797c8');
      } else {
        piece(.862*k,.29,.196,.238,.461,.227,'#ad5830',{rzAngle:.435*k,taper:.13, power:.9});
      }
      piece(.555*k,-.335,.675,.151,.115,.135,bodyColor,{rzAngle:k*.48,ryAngle:k*.41,rxAngle:.08});
    }
    if(i===0) {
      // A small whole strawberry, tilted left. Seeds lie on the berry surface.
      const a=.34, cs=Math.cos(a), sn=Math.sin(a);
      function fruit(x,y,z,w,h,d,c,o={}) {
        piece(x*cs-y*sn-.233,x*sn+y*cs+.743,z+.49,w,h,d,c,{...o,rzAngle:(o.rzAngle||0)+a});
      }
      fruit(0,0,0,.206,.235,.199,'#fe1b38',{taper:-.4,power:.94});
      for(let row=0;row<3;row++){
        const v=.493-row*.52;
        for(let j=0;j<4-row;j++){
          const u=(j-(3-row)/2)*.675, r=Math.pow(1-Math.pow(Math.abs(v),2.1),.47)*(1+.4*v);
          fruit(.207*r*Math.sin(u),v*.235,.20*r*Math.cos(u),.013,.025,.014,'#fff7bb',{ryAngle:u,rxAngle:-v*.71,rzAngle:-u*.21});
        }
      }
      for(let j=-2;j<=2;++j) {
        const t = j*1.34, x=Math.sin(t), z=Math.cos(t);
        fruit(.111*x,.242-.034*z,.111*z,.074,.143,.042,j%2?'#63c817':'#89e122',
          {ryAngle:t,rxAngle:1.99,taper:.51});
      }
      fruit(.013,.29,0,.034,.077,.032,'#67b630',{rzAngle:-.34});
    }
    if(i===1) {
      piece(0,.769,.269,.294,.186,.261,'#ffdf64',{power:.48,taper:.165});
      piece(0,.911,.27,.252,.059,.242,'#a64218',{power:.61});
      piece(-.136,.856,.476,.044,.081,.034,'#ae451a');
      piece(.018,1.019,.256,.1,.104,.1,'#ff3547');
      piece(.049,1.154,.237,.014,.078,.011,'#713b18',{rzAngle:-.42});
    }
    if(i===2) {
      for(let j=-1;j<=1;j++)
        piece(j*.395,.793-.088*Math.abs(j),-.05,.177,.253,.142,'#ffc948',{taper:.35,rzAngle:-.43*j});
      
    }
    if(i===3) {
      for(const j of [-1,1]) piece(j*.114,.838,.3,.133,.139,.129,'#8543c9');
      piece(0,.711,.468,.143,.142,.123,'#a859e9');
      piece(-.112,1.009,.337,.089,.153,.047,'#90da49',{rzAngle:.986,taper:.26});
      piece(.039,1.014,.322,.022,.09,.027,'#739d32',{rzAngle:-.397});
    }
    if(i===4) {
      piece(-.23,.689,.47,.242,.077,.062,'#fff2dc',{rzAngle:.356});
      for(const k of [-1,1]) for(const s of [-1,1])
        piece(-.23+k*.185-s*.02,.689+k*.067+s*.055,.47,.08,.079,.077,'#fff2dc');
    }
    return parts;
  }

  function paintFace(ctx,id,expression) {
    const c = ctx.canvas, size=c.width, unit=size/2;
    ctx.setTransform(unit,0,0,unit,unit,unit);
    ctx.clearRect(-1,-1,2,2);
    ctx.lineJoin='round';ctx.lineCap='round';
    function oval(x,y,w,h,fill,rot=0){
      ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,w,h,rot,0,tau);ctx.fill();
    }
    function path(d,color,width) {
      const p=new Path2D(d);
      if(width) {ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(p);}
      else {ctx.fillStyle=color;ctx.fill(p);}
    }
    if(flavors[id].build) {
      ctx.save();
      flavors[id].paint?.(ctx,oval,path,expression);
      ctx.restore();
      return;
    }
    const pink = ['#ff5377','#ff745a','#ff8194','#ff749d','#ff806f'][id];
    if(id===1) {
      for(const j of [-1,0,1]) oval(j*.15,-.49,.043,.113-Math.abs(j)*.031,'#f0872c',-.21*j);
    }
    if(id===4) oval(.331,-.015,.218,.256,'#cf7741',-.4);
    if(id===2) {
      for(const k of [-1,1]) oval(.126*k,-.48,.04,.056,'#209c75',k*.32);
      oval(0,.61,.416,.244,'#fff2c2');
      for(let j=-1;j<=1;++j)oval(j*.15,.414,.057,.022,'#ffcb6d',j*.22);
    }
    if(id===3||id===4) oval(0,.117,.213,.17,'#fff5da');
    const blink=expression==='blink', happy=expression==='joy', press=expression==='press';
    for(const k of [-1,1]) {
      ctx.save();ctx.translate(k*.537,.115);ctx.scale(k,1);
      ctx.save();ctx.rotate(-.081);ctx.scale(1,.58);
      const g=ctx.createRadialGradient(0,0,0,0,0,.178);
      g.addColorStop(0,pink+'ec');g.addColorStop(.52,pink+'cf');g.addColorStop(1,pink+'00');
      oval(0,0,.18,.18,g);ctx.restore();
      for(let j=-1;j<2;j++)oval(j*.046,0,.009,.023,'#fff5e6af',.36);
      ctx.restore();
      ctx.save();ctx.translate(k*.321,-.015);
      if(blink||happy) {
        path(happy?'M-.079 .012 Q0 -.104 .079 .012':'M-.065 0 Q0 .029 .065 0',dark,.033);
      } else if(press){
        ctx.scale(k,1);
        path('M.065 -.067 L-.051 0 L.063 .058',dark,.038);
      } else {
        const eye=ctx.createRadialGradient(.019,.06,0,.01,.015,.111);
        eye.addColorStop(0,'#8c4934');eye.addColorStop(.47,'#4a2424');eye.addColorStop(1,'#341a25');
        oval(0,0,.091,.104,eye);
        oval(-.026,-.043,.032,.035,'white');
        oval(.037,.031,.013,.013,'#fff9de');
      }
      ctx.restore();
      if(id===1) {
        ctx.save();ctx.scale(k,1);
        for(const s of [-1,1]) oval(.717,.086+s*.052,.063,.012,'#b3602b',s*.28);
        ctx.restore();
      }
    }
    if(id===3||id===4) {
      oval(0,.054,.065,.045,dark);oval(-.016,.039,.016,.009,'#ffefe3');
      path('M0 .086V.111 M-.09 .114 Q-.064 .176 0 .114 Q.062 .176 .09 .114',dark,.019);
      if(happy||press||id===4)path('M-.043 .145 Q-.046 .249 0 .243 Q.049 .243 .044 .145 Q.021 .138 0 .129 Q-.019 .14 -.043 .145','#ff7586');
    } else if(press) {
      oval(0,.103,.055,.069,dark);oval(0,.134,.038,.027,'#ff8199');
    } else {
      const mouth = 'M-.088 .067 Q0 .081 .088 .067 Q.08 .193 0 .193 Q-.08 .193 -.088 .067';
      path(mouth,dark);
      ctx.save();ctx.clip(new Path2D(mouth));oval(0,.184,.081,.061,'#ff8097');ctx.restore();
      path(mouth,dark,.019);
      path('M-.137 .04 C-.114 .091 -.032 .085 0 .03 C.032 .085 .114 .091 .137 .04',dark,.024);
      if(id===2)for(const k of [-1,1])oval(.081*k,-.077,.012,.021,'#178669',-.35*k);
    }
  }
  function rgb(hex) {return hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255);}
  return {flavors, shapes, paintFace, rgb};
})();
