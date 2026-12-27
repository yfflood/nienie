'use strict';
window.Sweets = (() => {
  const {cos,sin,PI,sqrt} = Math;
  const milk='#fff8df', cherry='#fa2548', ink='#42202c';

  function smile(ctx,oval,path,mood,y,span) {
    ctx.save();
    ctx.translate(0,y);
    for(const k of [-1,1]){
      const x=span*k;
      oval(x*1.34,.09,.097,.051,'#ff7890');
      oval(x*1.34-.024,.076,.023,.009,'#fff0d9');
      ctx.save();ctx.translate(x,0);
      if(mood==='press'||mood==='joy')path('M-.058 .013 Q0 -.081 .058 .013',ink,.032);
      else if(mood==='blink')oval(0,.007,.056,.013,ink);
      else {
        oval(0,0,.055,.074,ink);
        oval(-.014,-.026,.018,.021,'#fff');
      }
      ctx.restore();
    }
    if(mood==='press')oval(0,.074,.042,.049,ink);
    else path('M-.067 .048 Q0 .13 .067 .048',ink,.029);
    ctx.restore();
  }

  const pudding={
    name:'焦糖布丁',shell:'#ffcd3d',core:'#fff4bc',chip:'#ffa521',tint:'#fff1ab',
    sound:'wafer',liquid:['焦糖','#dc6922','#942512','#ffc35d'],animated:true,
    build(p){
      p(0,.016,0,.804,.698,.704,this.shell,{body:true,power:.44,taper:.197,detail:48});
      p(0,-.628,-.055,1.009,.116,.781,'#ce5711',{power:.708,detail:36});
      p(0,.641,.022,.715,.168,.627,'#b54a0b',{power:.655,detail:36});
      // Folded whipped cream, a tilted leaf and a stem nestled in the crown.
      p(-.084,.811,.103,.356,.131,.307,milk,{power:.84,detail:24});
      p(-.124,.907,.108,.261,.128,.233,milk,{rzAngle:-.138,detail:22});
      p(-.182,.998,.092,.14,.137,.139,milk,{taper:.46,rzAngle:.391,detail:20});
      p(.225,.938,.211,.194,.179,.178,cherry,{power:.859,detail:26});
      p(.261,1.138,.202,.023,.147,.024,'#773326',{rzAngle:-.364,detail:10});
      p(.448,1.129,.211,.082,.172,.064,'#76bd24',{rzAngle:-1.153,taper:.279,detail:16});
    },
    paint(ctx,oval,path,mood){
      path('M-.76 -.74H.76V-.535Q.67 -.51 .62 -.46C.59 -.417 .621 -.319 .533 -.31C.425 -.301 .526 -.53 .346 -.49C.23 -.475 .335 -.205 .188 -.207C.042 -.206 .208 -.49 -.006 -.465Q-.102 -.456 -.227 -.487C-.407 -.522 -.288 -.333 -.409 -.335C-.509 -.34 -.432 -.491 -.58 -.523Q-.69 -.53 -.76 -.587Z','#b54a0b');
      path('M.163 -.376Q.151 -.328 .156 -.29M-.435 -.427L-.435 -.393','#ffb34b',.018);
      smile(ctx,oval,path,mood,.023,.31);
    }
  };

  const cake={
    name:'草莓蛋糕',shell:'#ff99b0',core:'#fff6dc',chip:'#ff4f79',tint:'#ffdae1',
    sound:'wafer',liquid:['草莓酱','#fc345b','#b31636','#ffabc4'],
    build(p){
      // A band of fresh strawberry halves between two sponge layers.
      p(0,-.572,0,.947,.152,.655,'#f6b659',{power:.432,detail:30});
      p(0,-.249,.02,.934,.229,.673,milk,{power:.397,body:true,detail:32});
      p(0,-.016,.002,.94,.051,.647,'#ef2754',{power:.415,detail:22});
      p(0,.138,0,.944,.149,.655,'#ffc968',{power:.43,detail:30});
      p(0,.421,.012,.962,.183,.681,'#ffebea',{power:.446,detail:30});
      for(let i=-4;i<=4;i++){
        const a=i*.339;
        p(.837*sin(a),.364+.026*cos(i*3),.581*cos(a),.169,.159,.119,
          '#ffebea',{ryAngle:a,power:.873,detail:13});
      }
      for(const k of [-1,1]){
        for(let j=0;j<3;j++){
          p(k*(.624-.028*j),.598+.095*j,.16,.244-.05*j,.14-.012*j,.213-.04*j,
            milk,{taper:.162*j,rzAngle:.211*j*k,detail:15});
        }
        p(.355*k,.684,.236,.129,.127,.122,'#534096',{detail:16});
      }
      // Whole, upright strawberry with a leafy crown and individual seeds.
      p(0,.847,.187,.284,.31,.238,cherry,{taper:-.248,detail:28});
      for(let row=0;row<3;row++){
        const h=.49-.46*row, count=3+row;
        const r=sqrt(1-h*h)*(1+.248*h);
        for(let j=0;j<count;j++){
          const a=((j+.5)/count-.5)*2.36;
          p(.284*r*sin(a),.847+.31*h,.187+.238*r*cos(a),.014,.028,.014,
            '#ffe282',{ryAngle:a,rxAngle:-h,detail:7});
        }
      }
      for(let k=-2;k<=2;k++)
        p(.083*k,1.143-.024*k*k,.233,.063,.133,.062,k%2?'#73cb28':'#4ead1b',
          {rzAngle:-.867*k,taper:.366,detail:12});
    },
    paint(ctx,oval,path){
      for(let k=-2;k<=2;k++){
        ctx.save();ctx.translate(k*.363,.258);
        const slice='M-.153 .18Q-.161 .062 -.054 -.13Q0 -.218 .054 -.13Q.161 .062 .153 .18Z';
        path(slice,'#ff4758');
        path('M-.111 .181Q-.108 .064 0 -.118Q.108 .064 .111 .181Z','#ff9e9d');
        path('M-.049 .18Q-.066 .091 0 -.038Q.066 .091 .049 .18Z','#ffebbb');
        for(const s of [-1,1])oval(.077*s,.061,.008,.023,'#fff8c1',-.299*s);
        ctx.restore();
      }
    }
  };

  const macaron={
    name:'马卡龙',shell:'#7ddd86',core:'#eaffca',chip:'#42b975',tint:'#d8ffd8',
    sound:'wafer',liquid:['开心果','#97d544','#439933','#e9ff93'],lift:.028,
    build(p){
      // A small tilt shows the rounded shell and its crinkled biscuit edge.
      const angle=.244;
      const piece=(x,y,z,w,h,d,color,opts={})=>
        p(x*cos(angle)-y*sin(angle),.214+x*sin(angle)+y*cos(angle),z,w,h,d,color,
          {...opts,rzAngle:angle+(opts.rzAngle||0)});
      piece(0,0,0,.949,.205,.73,'#f98caa',{power:.68,detail:32});
      piece(0,-.038,.024,.969,.089,.747,'#fff2d1',{power:.694,detail:26});
      for(const k of [-1,1]){
        piece(0,.442*k,0,.933,.342,.753,this.shell,{power:.79,taper:.181*k,detail:39});
        piece(0,.215*k,.004,.986,.092,.758,'#43b975',{power:.537,detail:22});
        for(let i=-8;i<=8;i++){
          const a=.184*i;
          piece(.915*sin(a),(.229+.019*sin(i*5))*k,.704*cos(a),.109,
            .067+.018*cos(i*9),.069,i%3?'#59c576':'#83d975',{detail:9,ryAngle:a,rzAngle:sin(i*6.7)*.27});
        }
      }
      for(let i=0;i<13;i++){
        const x=.693*sin(5.35*i),yn=.63*cos(i*7.67);
        const exponent=2/.79,r=(1-Math.abs(yn)**exponent)**(1/exponent)*(1-.181*yn);
        const z=.753*(r**exponent-Math.abs(x/.933)**exponent)**(1/exponent);
        piece(x,.442+.342*yn,z,.019,.043,.02,i%3?'#268e5b':'#ffee76',
          {power:.72,rzAngle:i*1.88,detail:8});
      }
    }
  };

  const tea={
    name:'珍珠奶茶',shell:'#be91fa',core:'#ffeaff',chip:'#9362ef',tint:'#e7dbff',
    sound:'soda',liquid:['芋泥','#a66aea','#6331bc','#f5baff'],animated:true,
    build(p){
      p(0,-.027,0,.671,.719,.561,this.shell,{body:true,taper:-.125,power:.313,detail:48});
      p(0,-.716,.006,.572,.055,.476,'#eadbff',{power:.535,detail:22});
      p(0,.636,.02,.812,.11,.638,'#38bdbb',{power:.491,detail:30});
      p(0,.727,0,.862,.088,.652,'#77e8db',{power:.507,detail:34});
      p(0,.79,0,.711,.091,.557,'#d8fff5',{power:.552,detail:29});
      const lean=.374;
      for(let i=0;i<5;i++){
        p(.183+i*.102*sin(lean),.846+i*.102*cos(lean),.045,.099,.068,.096,
          i%2?milk:'#ff5280',{rzAngle:-lean,power:.39,detail:15});
      }
      p(.352,1.279,.046,.07,.012,.057,'#9a245c',{rzAngle:-lean,detail:10});
    },
    paint(ctx,oval,path,mood){
      path('M-.77 -.513 Q-.55 -.371 -.34 -.477T.05 -.486T.416 -.461T.8 -.511V-.68H-.77Z','#ffe4cd');
      path('M-.67 -.528 Q-.51 -.413 -.332 -.517T.05 -.508T.422 -.492T.74 -.513','#f9ac88',.024);
      for(const [x,y,r] of [[-.5,-.329,.041],[-.436,-.279,.026],[.433,-.315,.058],[.49,-.228,.021],[-.569,.019,.026],[.058,-.322,.021]]){
        oval(x,y,r,r,'#f9d6ff');
        oval(x+.004,y+.007,r*.63,r*.62,'#cda8ff');
      }
      for(const [x,y,r] of [[-.45,.52,.086],[-.265,.607,.103],[-.056,.57,.092],[.142,.597,.099],[.351,.558,.095],
        [.496,.433,.072],[-.296,.402,.083],[-.144,.302,.069],[.048,.368,.077],[.25,.379,.098],[.425,.208,.055]]){
        oval(x,y,r,r,'#462138');
        oval(x,y+.035,r*.7,r*.42,'#763950');
        oval(x-.024,y-.029,r*.29,r*.19,'#ffd3de',-.41);
      }
      smile(ctx,oval,path,mood,-.09,.288);
    }
  };

  const bar={
    name:'巧克力',shell:'#884225',core:'#ffe3c4',chip:'#bc6642',tint:'#ffd2c0',
    sound:'wafer',liquid:['巧克力','#9c4624','#561522','#ffb263'],
    build(p){
      const angle=-.156;
      function piece(x,y,z,w,h,d,col,opts={}){
        p(x*cos(angle)-y*sin(angle),.24+x*sin(angle)+y*cos(angle),z,w,h,d,col,
          {...opts,rzAngle:angle+(opts.rzAngle||0)});
      }
      piece(0,.162,-.07,.678,.789,.166,'#52211a',{power:.222,detail:38});
      for(let i=-1;i<=1;i++)for(let j=0;j<3;j++){
        const y=.73-.438*j;
        piece(.445*i,y,.088,.214,.21,.091,'#8d4627',{power:.313,detail:22});
        piece(.445*i,y,.167,.151,.146,.036,'#a95532',{power:.296,detail:17});
      }
      piece(0,-.565,.009,.753,.38,.276,'#fc4177',{power:.296,body:true,detail:36});
      piece(0,-.914,.01,.781,.077,.268,'#e92868',{power:.417,detail:22});
      for(let j=-6;j<=6;j++)
        piece(.111*j,-.927,.268,.022,.049,.016,'#ff6596',{power:.57,detail:7});
      for(let k=-1;k<=1;k++)
        piece(.475*k,-.196+.066*k*k,.256,.29,.094,.062,'#ffc523',
          {power:.484,rzAngle:k*.289,detail:18});
    },
    paint(ctx,oval,path){
      ctx.translate(0,-.24);ctx.rotate(.156);
      for(const k of [-1,1]){
        for(const y of [.393,.472,.665,.744])
          path('M'+(.292*k)+' '+y+'H'+(.771*k),'#ffb332',.029);
        oval(.477*k,.569,.049,.049,'#ffed85');
      }
      oval(0,.562,.333,.256,'#ffc52c');
      oval(0,.562,.301,.228,'#fffadd');
      path('M0 .727C-.368 .536 -.125 .322 0 .485C.125 .322 .368 .536 0 .727Z','#e32455');
      oval(-.089,.49,.04,.017,'#ffb3c6',-.42);
    }
  };
  return [pudding,cake,macaron,tea,bar];
})();
