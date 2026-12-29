'use strict';
window.NewCollection=(()=>{
  const {cos,sin,sqrt,abs,PI,exp}=Math;
  const ink='#472039',milk='#fff8df',tau=2*PI;
  function eye(ctx,oval,path,mood,x,y,r){
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    if(mood==='blink')path('M-.81 0 Q0 .5 .81 0',ink,.38);
    else if(mood==='press'||mood==='joy')path('M-.85 .1 Q0 -1.14 .85 .1',ink,.4);
    else{
      oval(0,0,.91,1.04,ink);
      oval(.03,.54,.54,.31,'#955048');
      oval(-.29,-.38,.328,.32,'#ffffff');
      oval(.368,.25,.133,.133,'#fffde3');
    }
    ctx.restore();
  }
  function blush(oval,x,y,w){
    oval(x,y,w,.51*w,'#ff7082');
    oval(x-.25*w,y-.14*w,w*.26,.107*w,'#ffebd9',-.19);
  }
  function smile(ctx,oval,path,mood,x,y,scale){
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
    for(const k of [-1,1]){
      eye(ctx,oval,path,mood,k*.306,0,.089);
      blush(oval,k*.447,.119,.105);
    }
    if(mood==='press'){
      oval(0,.072,.044,.058,ink);
      oval(0,.103,.032,.023,'#ff8d79');
    }else path('M-.077 .044Q0 .17 .077 .044',ink,.03);
    ctx.restore();
  }
  function flower(p,x,y,z,r){
    for(let j=0;j<5;j++){
      const a=j*tau/5+.3;
      p(x-r*.59*sin(a),y+r*.59*cos(a),z,r*.358,r*.49,r*.216,milk,{rzAngle:a,detail:11});
    }
    p(x,y,z+.15*r,r*.444,r*.439,r*.317,'#ffb024',{detail:15});
  }
  // The two faces of the taiyaki share the same pressed scale pattern.
  const fish={
    name:'鲷鱼烧',shell:'#ffad32',core:'#ffe2be',chip:'#d9811d',tint:'#ffe6ab',
    liquid:['红豆沙','#c35254','#762440','#ffaaa0'],sound:'wafer',animated:true,wrapPrint:true,
    coat:[.62,.94,.58],lift:-.045,
    build(p){
      p(-.237,.144,0,.819,.672,.411,this.shell,{power:.936,body:true,detail:68,
        relief(x,y,z){
          const k=cos(15.3*x+12.56*y)*cos(15.3*x-12.56*y);
          return .018*k*z*z*Math.max(0,Math.min(1,x*5+.73));
        }});
      for(const k of [-1,1]){
        // Broad toasted flukes, a pressed edge and folded rays.
        p(.755,.13+k*.207,0,.203,.414,.152,'#f79622',{rzAngle:-k*.713,taper:.155*k,power:.79,detail:27});
        p(.796,.13+k*.219,.113,.081,.29,.058,'#ffc047',{rzAngle:-k*.754,taper:.15*k,detail:15});
        p(-.087,.14+k*.59,0,.417,.203,.141,'#e78517',{rzAngle:-k*.27,detail:23});
        for(let j=0;j<4;j++)
          p(-.366+.159*j,.14+k*(.717-j*.039),.079,.057,.129,.047,'#ffa327',
            {rzAngle:-k*.603,detail:11});
        p(-.083,.016,k*.388,.211,.105,.069,'#e47b16',{rzAngle:-.4,detail:22});
        p(-.075,.033,k*.428,.154,.068,.047,'#ffca56',{rzAngle:-.4,detail:16});
      }
      p(-1.034,.139,0,.036,.051,.058,'#ff9c26',{ring:.059,ryAngle:PI/2,detail:18});
    },
    paint(ctx,oval,path,mood){
      ctx.translate(-.237,-.144);
      path('M-.21 -.63Q.085 .011-.21 .63','#c0641c',.033);
      path('M-.238 -.624Q.057 .011-.238 .624','#ffe392',.025);
      for(let j=0;j<4;j++)for(let i=-2;i<=2;i++){
        const x=.046+.175*j,y=.205*(i+.5*(j%2));
        if((x+.08)**2+1.53*y*y>.537)continue;
        ctx.save();ctx.translate(x,y);
        path('M0 -.101C.139 -.077 .139 .077 0 .101','#b3521c',.023);
        path('M-.015 -.077C.085 -.052 .085 .058-.015 .086','#ffdc77',.018);
        ctx.restore();
      }
      oval(-.455,-.115,.152,.153,'#c26215');
      oval(-.455,-.115,.129,.13,'#ffe399');
      eye(ctx,oval,path,mood,-.455,-.115,.096);
      blush(oval,-.419,.118,.103);
      path('M-.721 .016Q-.657 .091-.594 .012','#76321e',.025);
    }
  };
  const frog={
    name:'小树蛙',shell:'#78e855',core:'#e4ffae',chip:'#37c35f',tint:'#e3ffbd',
    sound:'toy',animated:true,keepPaint:true,
    build(p){
      p(0,.371,0,.924,.548,.658,this.shell,{power:.883,taper:.094,detail:48,body:true});
      p(0,-.232,-.045,.59,.514,.47,'#48c850',{detail:36});
      p(0,-.263,.193,.475,.44,.339,'#fffaca',{detail:35});
      for(const k of [-1,1]){
        p(k*.521,.85,-.03,.334,.35,.315,this.shell,{detail:31});
        p(k*.517,.867,.116,.248,.258,.202,'#fffed9',{body:true,detail:28});
        p(k*.642,-.401,-.093,.294,.341,.323,'#48ce55',{rzAngle:-k*.329,detail:25});
        p(k*.442,-.393,.37,.129,.318,.122,'#67dc52',{rzAngle:k*.251,detail:22});
        for(let i=0;i<3;i++)
          p(k*(.39+i*.116),-.638-.044*(i%2),.457,.091,.087,.162,'#9aef51',{ryAngle:(i-1)*.46*k,detail:12});
      }
      flower(p,-.823,.902,.234,.176);
    },
    paint(ctx,oval,path,mood){
      for(const k of [-1,1]){
        eye(ctx,oval,path,mood,k*.512,-.848,.137);
        oval(.098*k,-.558,.023,.03,'#268d43',.27*k);
        blush(oval,.594*k,-.367,.146);
      }
      path('M-1 .059C-.598 .063-.439-.19 0-.163C.439-.19 .598 .063 1 .059V1H-1Z','#fffad6');
      if(mood==='press')oval(0,-.33,.076,.095,ink);
      else{
        path('M-.358-.416C-.248-.274 .248-.274 .358-.416C.302-.126-.302-.126-.358-.416Z',ink);
        oval(0,-.257,.138,.038,'#ff8095');
      }
    }
  };
  const peach={
    name:'水蜜桃',shell:'#ff8a9b',core:'#fff4d6',chip:'#fa607d',tint:'#ffdee6',sound:'fruit',
    liquid:['桃汁','#ff8882','#e23461','#ffe695'],animated:true,wrapPrint:true,
    coat:[.92,.83,.91],lift:.046,
    build(p){
      p(0,.096,0,.917,.844,.757,this.shell,{body:true,power:.968,taper:-.18,detail:76,
        relief(x,y,z){
          const u=x-.099*sin(3.7*y)-.065*(1-y);
          return -.094*exp(-u*u*86)*z*(.37+.58*y*y+.2*y);
        }});
      for(const k of [-1,1])p(k*.356,.551,-.007,.513,.452,.452,this.shell,{body:true,detail:31});
      p(.011,.956,-.034,.049,.214,.051,'#7c3d24',{rzAngle:-.16,detail:16});
      for(const k of [-1,1]){
        const w=k>0?.407:.322;
        p(k*w,1.089,.035,.141,w+.047,.161,k>0?'#64be27':'#93dc39',
          {rzAngle:-k*1.228,taper:.42,power:.898,detail:24});
        p(k*(w-.058),1.067,.189,.014,w*.693,.012,'#c6ed57',{rzAngle:-k*1.24,detail:10});
      }
    },
    paint(ctx,oval,path,mood){
      const g=ctx.createLinearGradient(0,-.975,0,.716);
      for(const [t,c] of [[0,'#fc4671'],[.37,'#ff8490'],[.67,'#ffbbb1'],[1,'#fff6c5']])
        g.addColorStop(t,c);
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
      for(let j=0;j<24;j++){
        const x=sin(5*j)*.628,y=-.526-.24*cos(2.755*j);
        oval(x,y,.011+.005*(j%3),.014,j%2?'#ffe2aebd':'#db42648c');
      }
      smile(ctx,oval,path,mood,0,-.04,1.128);
    }
  };
  const roll={
    name:'抹茶卷',shell:'#8ec240',core:'#f9ffd8',chip:'#6ba22e',tint:'#efffc2',sound:'wafer',
    coat:[.46,1.05,.48],lift:.045,
    build(p){
      p(0,.054,0,.845,.559,.845,'#69922c',{power:.31,radialPower:1,detail:48,rxAngle:PI/2});
      for(const k of [-1,1])
        p(0,.054,k*.479,.819,.129,.819,this.shell,{body:true,power:.38,radialPower:1,detail:46,rxAngle:PI/2});
      for(const k of [-1,0,1]){
        const y=.911-.091*k*k;
        for(let i=0;i<3;i++)
          p(.361*k-.044*i,y+.082*i,.075,.249-i*.056,.134-i*.012,.233-i*.042,milk,
            {taper:.14*i,rzAngle:.231*i,detail:16});
      }
      for(const k of [-1,1]){
        p(k*.241,1.035,.341,.153,.153,.134,k===1?'#bd2042':'#ef2640',{detail:22});
        p(k*.244+.034,1.19,.326,.013,.103,.012,'#875425',{rzAngle:-.38,detail:9});
      }
      p(.418,1.145,.292,.086,.21,.065,'#83d122',{rzAngle:-1.018,taper:.29,detail:17});
    },
    wrapPrint:true,
    paint(ctx,oval){
      ctx.translate(0,-.054);
      ctx.beginPath();
      for(let j=0;j<220;j++){
        const a=j*.061+.238,r=.038+.0478*j*.061;
        ctx.lineTo(r*cos(a),r*sin(a));
      }
      ctx.strokeStyle='#689f2c';ctx.lineWidth=.204;ctx.stroke();
      ctx.strokeStyle=milk;ctx.lineWidth=.16;ctx.stroke();
      for(let j=0;j<67;j++){
        const a=2.4*j,r=.733+.028*cos(j*3.651);
        oval(cos(a)*r,sin(a)*r,.009,.016,j%3?'#c8ea61':'#649626',a);
      }
      for(const [x,y] of [[-.184,.506],[.431,-.181],[-.264,-.234],[-.462,.157],[.056,.228]]){
        oval(x,y,.071,.047,'#904233',.46);
        oval(x-.02,y-.007,.023,.009,'#ee9657',.46);
      }
    }
  };
  const ice={
    name:'彩虹冰棒',shell:'#ff80ae',core:'#b4f6f3',chip:'#9947ef',tint:'#ffdae7',sound:'candy',
    rainbow:true,animated:true,wrapPrint:true,coat:[1.05,.53,.83],lift:.035,
    build(p){
      p(0,-.502,0,.144,.312,.075,'#f8b963',{power:.584,detail:23});
      p(0,.487,0,.643,.76,.369,'#713a34',{power:.464,taper:.045,body:true,detail:48});
      // Raised sugar rods follow the curved edge of the chocolate cap.
      for(let j=0;j<7;j++){
        const x=-.469+.155*j,y=1.061+.081*sin(j*2.93+.76),v=(y-.487)/.76;
        const e=2/.464,t=1-.045*v;
        const z=.369*t*(1-abs(x/(.643*t))**e-v**e)**(1/e);
        p(x,y,z,.022,.058,.022,['#ffe268','#ff7499','#67e2f9',milk][j%4],
          {rzAngle:1.2*j+.49,power:.724,detail:10});
      }
    },
    paint(ctx,oval,path,mood){
      const colors=['#ff4b86','#ff8c38','#ffd33b','#72e468','#27d4f2','#a974ff'];
      for(let i=0;i<6;i++){
        const y=-.852+.184*i;
        ctx.beginPath();ctx.moveTo(-1,y+.03);
        for(let j=-1;j<=1.025;j+=.025)ctx.lineTo(j,y+.039*sin(6*j+i*.2));
        ctx.lineTo(1,1);ctx.lineTo(-1,1);ctx.fillStyle=colors[i];ctx.fill();
      }
      path('M-1-1H1V-.786Q.423-.911 .346-.81C.289-.731 .364-.676 .263-.629C.114-.566 .249-.846-.012-.814Q-.184-.833-.216-.897Q-.426-.974-.463-.776C-.477-.657-.604-.664-.593-.836L-1-.85Z','#653230');
      for(let j=0;j<8;j++){
        const x=-.5+.14*j,y=-.9+.037*sin(j*4);
        oval(x,y,.019,.047,j%2?milk:colors[j%6],-1+j*.71);
      }
      smile(ctx,oval,path,mood,0,-.393,1.022);
      path('M-.552-.539L-.552-.262M.536-.036L.536 .088','#ffffffa1',.038);
    }
  };
  const bee={
    name:'小蜜蜂',shell:'#ffd443',core:'#ffe8ab',chip:'#f5a617',tint:'#fff5ab',sound:'candy',
    liquid:['蜂蜜','#ffa514','#ce520e','#fff275'],animated:true,keepPaint:true,
    build(p){
      const cocoa='#542536';
      for(const k of [-1,1]){
        p(.74*k,.345,-.232,.265,.516,.16,'#94eafb',{rzAngle:-k*.675,detail:24});
        p(.732*k,-.083,-.172,.187,.372,.138,'#79d8ff',{rzAngle:-k*1.126,detail:20});
        p(.339*k,1.052,-.069,.034,.224,.036,cocoa,{rzAngle:-k*.476,detail:11});
        p(.433*k,1.225,-.074,.099,.097,.098,cocoa,{detail:17});
        p(k*.239,-.61,.018,.149,.145,.16,cocoa,{detail:16});
      }
      p(0,-.245,0,.516,.451,.442,cocoa,{detail:32});
      p(0,-.305,0,.521,.125,.456,this.shell,{power:.681,detail:32});
      p(0,.468,.078,.741,.604,.663,this.shell,{power:.896,taper:.087,detail:46,body:true});
      for(const k of [-1,1])
        p(k*.441,-.179,.267,.129,.206,.138,'#ffb232',{rzAngle:-k*.482,detail:20});
      flower(p,.524,.868,.482,.193);
    },
    paint(ctx,oval,path,mood){
      smile(ctx,oval,path,mood,0,-.421,.954);
      for(const k of [-1,0,1])oval(k*.145,-.86+.035*abs(k),.039,.057,'#ffa723',.18*k);
    }
  };
  return [fish,frog,peach,roll,ice,bee];
})();
