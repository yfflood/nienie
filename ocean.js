'use strict';
window.Ocean = (() => {
  const ink='#39293c', pearl='#fffaf0';
  // The decal texture uses screen coordinates, with positive Y downwards.
  function face(ctx,oval,path,mood,x,y,size=1,beak=false) {
    ctx.save();
    ctx.translate(x,-y);
    ctx.scale(size,size);
    for(const side of [-1,1]){
      const cx=side*.268, cheek=side*.419;
      oval(cheek,.115,.107,.056,'#ff7091',side*.1);
      oval(cheek-.028,.098,.027,.012,'#ffdade',-.25);
      ctx.save();ctx.translate(cx,0);
      if(mood==='press'||mood==='joy'){
        path('M-.078 .014Q0 -.102 .078 .014',ink,.034);
      }else if(mood==='blink'){
        path('M-.073 0Q0 .034 .073 0',ink,.032);
      }else{
        oval(0,0,.083,.103,ink);
        oval(.008,.055,.049,.032,'#78425d');
        oval(-.026,-.04,.029,.032,'#ffffff');
        oval(.034,.027,.014,.015,'#fff7e8');
      }
      ctx.restore();
    }
    if(!beak){
      if(mood==='press'){
        oval(0,.092,.047,.056,ink);
        oval(0,.118,.033,.021,'#ff8da6');
      }else{
        path('M-.093 .052Q0 .109 .093 .052C.087 .193-.087 .193-.093 .052Z',ink);
        oval(0,.124,.056,.027,'#ff8696');
        path('M-.093 .052Q0 .109 .093 .052C.087 .193-.087 .193-.093 .052Z',ink,.018);
      }
    }
    ctx.restore();
  }
  const whale={
    name:'小鲸鱼',shell:'#4198ff',core:'#c5f7ff',chip:'#347deb',tint:'#cbecff',
    sound:'soda',animated:true,keepPaint:true,liquid:['海盐','#13bfe7','#1266bd','#92fff5'],
    build(p){
      p(-.157,.127,0,.813,.726,.675,this.shell,{body:true,power:.925,taper:.045,detail:51});
      // The rising fluke and flippers sit on opposite sides of the body.
      p(.544,.113,-.127,.232,.533,.208,'#3f8df6',{rzAngle:-.61,taper:.24});
      p(.619,.672,-.093,.128,.254,.146,this.shell,{rzAngle:.507,taper:.19});
      p(.864,.636,-.092,.131,.213,.14,this.shell,{rzAngle:-.854,taper:.19});
      p(-.825,-.166,.09,.154,.271,.189,'#337cf1',{rzAngle:-.656});
      p(.348,-.168,.433,.173,.322,.139,'#3389fd',{rzAngle:.737,taper:-.12});
      p(-.209,.935,-.026,.061,.171,.07,'#45dcff',{power:.72});
      for(const k of [-1,1]){
        p(-.209+k*.108,1.075,-.026,.071,.196,.093,'#57e0ff',{rzAngle:-k*.91,taper:-.18});
        p(-.209+k*.265,1.132,-.026,.122,.098,.113,'#66e6ff',{rzAngle:-k*.25});
      }
      p(-.211,1.143,-.029,.093,.129,.099,'#6deaff');
    },
    paint(ctx,oval,path,mood){
      path('M-1 .059C-.614 .233-.243 .075 .059 .296Q.25 .465 .54 .39V.84H-1Z','#edffff');
      for(const x of [-.68,-.47,-.26,-.05]){
        ctx.save();ctx.translate(x,.287);
        path('M0 0Q-.029 .139 .041 .34','#ade5f8',.019);ctx.restore();
      }
      for(const [x,y,r] of [[.154,-.39,.056],[.282,-.348,.037],[.231,-.482,.025]])
        oval(x,y,r,r,'#9de7ff');
      face(ctx,oval,path,mood,-.319,.188,.916);
    }
  };
  const octopus={
    name:'章鱼',shell:'#ff6a79',core:'#ffdbdc',chip:'#ed365f',tint:'#ffcfdb',
    sound:'fruit',animated:true,keepPaint:true,liquid:['树莓','#ff3865','#b9134c','#ff9bb0'],
    build(p){
      p(0,.455,0,.775,.73,.681,this.shell,{body:true,taper:-.067,power:.918,detail:48});
      for(const k of [-1,1]){
        p(k*.466,-.29,-.166,.283,.303,.235,'#f44c70',{rzAngle:k*.509});
        p(k*.214,-.402,.295,.204,.337,.246,this.shell,{rzAngle:k*.16,taper:-.08});
        p(k*.574,-.333,.193,.187,.323,.212,'#ff5878',{rzAngle:k*.502});
        p(k*.763,-.129,.09,.299,.163,.19,'#ff7786',{rzAngle:k*.15});
        p(k*.906,.013,.113,.136,.217,.144,'#ff7786',{rzAngle:-k*.249,detail:18});
        for(const [x,y,z,r] of [[.92,.084,.239,.051],[.869,-.064,.274,.046],[.731,-.118,.275,.037]]){
          p(k*x,y,z,r,r,.017,'#ffd8cd',{detail:9});
          p(k*x,y,z+.012,r*.51,r*.52,.011,'#f66481',{detail:8});
        }
      }
      p(0,.291,.685,.118,.11,.047,'#84203c',{detail:18});
      p(0,.291,.715,.059,.059,.06,'#ef385a',{ring:.104,detail:30});
      // A tiny starfish resting on the dome.
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4+.24;
        p(.447-.086*Math.sin(a),1.008+.086*Math.cos(a),.392,.058,.121,.052,'#ffbc23',
          {rzAngle:a,taper:.235,detail:14});
      }
      p(.447,1.008,.428,.089,.09,.058,'#ffca28',{detail:15});
      p(.418,1.04,.48,.021,.024,.008,pearl,{detail:7});
    },
    paint(ctx,oval,path,mood){
      for(const [x,y,w] of [[-.348,-.901,.067],[-.202,-.849,.045],[-.456,-.789,.032]])
        oval(x,y,w,w*.776,'#ffa49e',-.39);
      face(ctx,oval,path,mood,0,.466,1.076,true);
    }
  };
  const fish={
    name:'小丑鱼',shell:'#ff851b',core:'#fff2b9',chip:'#ff5415',tint:'#ffe5b2',
    sound:'candy',animated:true,keepPaint:true,lift:-.017,
    build(p){
      p(-.194,.233,0,.793,.737,.612,this.shell,{body:true,detail:52,taper:.029});
      for(const k of [-1,1]){
        p(-.029,.235+k*.597,-.051,.393,.285,.205,ink,{rzAngle:-k*.156,taper:.17,detail:24});
        p(-.048,.235+k*.57,.012,.34,.25,.197,'#ff6619',{rzAngle:-k*.156,detail:24});
      }
      p(.711,.225,-.076,.356,.332,.198,ink,{power:.72,rzAngle:-Math.PI/2,taper:-.522,detail:30});
      p(.694,.225,-.008,.311,.302,.202,'#ff7516',{power:.72,rzAngle:-Math.PI/2,taper:-.54,detail:28});
      p(.037,-.004,.55,.239,.131,.099,ink,{rzAngle:-.461,taper:.11,detail:23});
      p(.009,.011,.583,.214,.11,.107,'#ffa91d',{rzAngle:-.461,detail:22});
    },
    paint(ctx,oval,path,mood){
      for(const [d,w] of [['M-.084 -1.15C.287 -.691 .207 .016 -.089 .594',.235],
        ['M.353 -1.1C.687 -.392 .54 .197 .297 .512',.131]]){
        path(d,ink,w+.073);path(d,pearl,w);
      }
      oval(-.528,-.649,.047,.023,'#ffe083',-.4);
      oval(-.425,-.682,.029,.016,'#ffe083',-.4);
      face(ctx,oval,path,mood,-.466,.284,.788);
    }
  };
  const turtle={
    name:'海龟',shell:'#67e197',core:'#e2ffd3',chip:'#22b489',tint:'#bff3dc',
    sound:'toy',animated:true,keepPaint:true,
    build(p){
      p(0,.34,-.207,.802,.793,.424,'#ffdd79',{power:.889,detail:39});
      p(0,.401,-.103,.766,.734,.492,'#23b688',{power:.922,body:true,detail:44});
      for(const k of [-1,1]){
        p(.637*k,.866,-.214,.183,.326,.166,this.shell,{rzAngle:-k*.774,taper:.102});
        p(.751*k,-.101,-.061,.222,.467,.187,this.shell,{rzAngle:k*.489,taper:.197});
        for(const [x,y,r] of [[.845,-.244,.054],[.777,-.317,.035]])
          p(k*x,y,.1,r*.78,r,.026,'#35b984',{rzAngle:k*.468,detail:10});
      }
      p(0,-.186,.454,.615,.554,.529,this.shell,{power:.9,taper:.066,body:true,detail:46});
    },
    paint(ctx,oval,path,mood){
      // Hexagonal scutes wrap the raised upper shell.
      const seam='#88ec9e';
      path('M-.326 -.57L-.255 -.882L0 -.966L.255 -.882L.326 -.57L0 -.405Z','#28c994');
      path('M-.326 -.57L-.255 -.882L0 -.966L.255 -.882L.326 -.57L0 -.405Z',seam,.03);
      for(const k of [-1,1]){
        ctx.save();ctx.scale(k,1);
        path('M.255 -.882L.626 -1M.326 -.57L.61 -.463L.808 -.626',seam,.03);
        path('M.61 -.463L.659 -.171',seam,.03);
        oval(.44,-.758,.067,.033,'#76e49d',.51);
        ctx.restore();
      }
      path('M-.603 .399Q0 .58 .603 .399L.692 .609Q0 .915-.692 .676Z','#fff3b8');
      for(const [x,y,r] of [[0,-.144,.059],[.123,-.092,.036],[-.123,-.092,.036]])
        oval(x,y,r,r*.86,'#20b979');
      face(ctx,oval,path,mood,0,-.164,.937);
    }
  };
  const jelly={
    name:'水母',shell:'#af88ff',core:'#ffe3f6',chip:'#854de5',tint:'#eddcff',
    sound:'soda',animated:true,keepPaint:true,liquid:['葡萄','#a25bff','#5d2ba8','#e8bcff'],
    build(p){
      p(0,.539,0,.824,.701,.692,this.shell,{body:true,power:.93,taper:.244,detail:49});
      // Overlapping curved arms sit behind the ruffled rim.
      for(let j=-2;j<=2;j++){
        const a=j%2===0?1:-1, x=j*.302;
        const color=j%2===0?'#b789fa':'#ff9fd9';
        const off=Math.abs(j)*.071;
        p(x,.019+off,-.064,.129,.413,.151,color,{rzAngle:a*.294,detail:21});
        p(x+.027*a,-.43+off,-.071,.124,.314,.153,color,{rzAngle:-a*.391,taper:.145,detail:21});
      }
      for(let j=-2;j<=2;j++)p(j*.326,.05+.019*j*j,.248-.062*j*j,.204,.185,.261,
        '#d2a3ff',{detail:21});
      // Two pearlescent loops and a bead form a bow.
      for(const k of [-1,1]){
        p(-.453+k*.122,1.006+k*.065,.342,.108,.145,.074,'#ff6dbd',
          {rzAngle:.49-k*1.57,taper:-.25,detail:18});
      }
      p(-.453,1.006,.392,.082,.077,.065,'#ffb8e0',{detail:15});
    },
    paint(ctx,oval,path,mood){
      for(const [x,y,r] of [[.364,-.895,.081],[.504,-.793,.042],[.225,-.811,.031],[-.56,-.732,.037]])
        oval(x,y,r,r*.675,'#e7ceff',x*.92);
      face(ctx,oval,path,mood,0,.526,1.14);
    }
  };
  return [whale,octopus,fish,turtle,jelly];
})();
