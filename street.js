'use strict';
window.Street = (() => {
  const {cos,sin,PI,sqrt}=Math;
  const tau=PI*2;
  function tilted(p,angle,cy=.24){
    return (x,y,z,w,h,d,tone,opt={})=>p(x*cos(angle)-y*sin(angle),
      cy+y*cos(angle)+x*sin(angle),z,w,h,d,tone,
      {...opt,rzAngle:angle+(opt.rzAngle||0)});
  }
  function smile(ctx,oval,path,mood,k){
    ctx.save();ctx.scale(k,k);
    const ink='#512132';
    for(const side of [-1,1]){
      const x=.242*side;
      oval(x*1.39,.078,.092,.051,'#ff7584');
      oval(x*1.39-.018,.065,.031,.01,'#ffe4d4');
      if(mood==='blink'||mood==='press'){
        ctx.save();ctx.translate(x,0);
        path('M-.057 0Q0 -.071 .057 0',ink,.031);
        ctx.restore();
      }else{
        oval(x,-.032,.056,.079,ink);
        oval(x-.018,-.062,.018,.022,'#ffffff');
        oval(x+.026,-.004,.011,.01,'#ffedf1');
      }
    }
    if(mood==='press')oval(0,.03,.041,.045,ink);
    else path('M-.062 .014Q0 .101 .062 .014',ink,.027);
    ctx.restore();
  }

  // One continuous bamboo skewer, four glazed hawthorns and toasted sesame.
  const skewerTilt=-.762, heightOnStick=i=>i*.565-.69;
  const hawthorns=[.319,.327,.314,.304].map((r,i)=>{
    const y=heightOnStick(i);
    return {x:-y*sin(skewerTilt),y:.24+y*cos(skewerTilt),r,z:0,
      color:i%2?'#ee1124':'#fb2530',core:'#ff9a74',chip:'#bf172c'};
  });
  const skewer={
    name:'糖葫芦',shell:'#f4243e',chip:'#c41224',core:'#ffcdad',tint:'#ffdbd7',sound:'fruit',
    pearls:hawthorns,coat:[1.08,.56,.98],
    build(p){
      const piece=tilted(p,skewerTilt);
      piece(0,-.151,-.022,.033,1.214,.032,'#d99348',{power:.351,detail:18});
      piece(0,-1.163,.001,.012,.191,.011,'#ffe69a',{power:.474,detail:10});
      for(const [i,fruit] of hawthorns.entries()){
        const y=heightOnStick(i),{r}=fruit;
        p(fruit.x,fruit.y,fruit.z,r,r*.989,r,fruit.color,{body:true,detail:35,rzAngle:skewerTilt});
        if(i<hawthorns.length-1)piece(.003,y+.283,0,.182,.071,.183,'#ef5c0c',{detail:18});
        for(let j=0;j<8;j++){
          const a=(i*.89+j*2.397), v=(j%3)*.163+.429;
          const x=sin(a)*v,b=cos(a)*v;
          const z=sqrt(1-v*v);
          piece(x*r,y+b*r*.989,z*r,.013,.03,.011,j%3?'#ffedb5':'#ffcc76',
            {detail:7,rzAngle:a*.64,ryAngle:x,rxAngle:-b});
        }
      }
      piece(0,1.297,0,.04,.034,.04,'#be6636',{detail:10});
    },
    paint(ctx,oval,path){
      ctx.translate(0,-.24);ctx.rotate(-skewerTilt);
      for(let i=0;i<hawthorns.length;i++){
        ctx.save();ctx.translate(0,-heightOnStick(i));
        path('M-.237 .122Q-.297 .013 -.226 -.12','#fff0c6',.021);
        oval(-.238,.078,.022,.055,'#fffaf2',-.12);
        oval(-.202,-.153,.017,.016,'#fff3dd');
        path('M.167 .197Q.21 .165 .229 .101','#ff8c34',.023);
        ctx.restore();
      }
    }
  };

  // The skin peels back in two uneven strips around the hot, torn flesh.
  const yam={
    name:'流心红薯',shell:'#b1364b',chip:'#8b233b',core:'#ffce58',tint:'#ffe1b6',
    sound:'wafer', liquid:['蜜薯','#ff8b10','#bc3c07','#ffe768'],
    build(p){
      const piece=tilted(p,-.843);
      piece(0,0,0,.626,1.182,.585,this.shell,{power:.925,taper:.032,body:true,detail:58});
      piece(.063,-.909,-.064,.335,.327,.346,'#9e2c3f',{taper:-.523,rzAngle:.289,detail:24});
      piece(-.042,.932,-.047,.285,.308,.283,'#963043',{taper:.575,rzAngle:.253,detail:24});
      piece(-.032,.041,.43,.401,.844,.231,'#e06508',{power:.843,detail:39});
      piece(-.024,.062,.473,.358,.784,.242,'#ffb318',{power:.863,body:true,detail:45});
      for(const side of [-1,1]){
        for(let i=-3;i<=3;i++){
          const v=i/4.1, k=sqrt(1-v*v);
          const x=side*(.378+.028*cos(i*3.47+side))*k-.03;
          piece(x,.192*i+.066,.511*k+.031,.069,.159,.057,
            i%2?'#a52d31':'#bc4435',{rzAngle:side*.29*v+.083*sin(i*9),detail:14});
          piece(x-side*.048,.192*i+.066,.519*k+.064,.032,.136,.031,
            '#ff8921',{rzAngle:side*.29*v,detail:11});
        }
      }
    },
    paint(ctx,oval,path){
      ctx.translate(0,-.24);ctx.rotate(.843);
      for(const s of [-1,1]){
        for(let i=-3;i<=3;i++){
          const y=.203*i+.029*sin(2*i+s),x=s*(.491-.163*y*y+.027*sin(4*i));
          oval(x,y,.017,.057,'#752035',s*.57);
          oval(x-s*.023,y+.008,.009,.039,'#f77f64',s*.57);
          oval(x+s*.047,y-.089,.013,.023,'#772038',s*.35);
        }
      }
      path('M-.236 .473Q-.371 .091 -.24 -.461M-.12 -.598Q-.228 -.424 -.158 -.21',
        '#ffe665',.038);
      path('M.165 -.554Q.369 -.242 .199 .248M.073 .403Q.034 .517 -.041 .589',
        '#eb7707',.029);
      for(let i=0;i<26;i++)oval(.204*sin(i*2.13),.514*cos(i*.69)-.081,
        .008,.019+.018*(i%3),i%3?'#ffda50':'#f59311',sin(i*.6)*.4);
      oval(-.056,-.049,.052,.17,'#fff397',.062);
    }
  };

  const duckEgg={
    name:'流心鸭蛋',shell:'#69d6cc',core:'#ffdc83',chip:'#32aaae',tint:'#c0f6ee',
    sound:'wafer',liquid:['咸蛋黄','#ff8915','#cc4108','#ffdd4a'],animated:true,
    build(p){
      const piece=tilted(p,-.194);
      piece(0,0,-.055,.832,1.015,.531,this.shell,{taper:.155,body:true,detail:48});
      piece(.036,.016,.182,.768,.936,.296,'#ddfff5',{taper:.16,detail:42});
      piece(.045,.028,.271,.721,.889,.296,'#fffef0',{taper:.162,power:.97,body:true,detail:42});
      piece(.03,-.114,.495,.472,.474,.122,'#ffb41d',{detail:32});
      piece(.027,-.096,.546,.424,.427,.235,'#ff7805',{power:.953,body:true,detail:40});
      for(let i=0;i<19;i++){
        const a=i*tau/19;
        const radius=.388+.008*cos(i*2.66);
        piece(.027+radius*cos(a),-.096+radius*sin(a),.588,.052,.055,.051,
          i%3?'#ff9315':'#ffc333',{detail:8});
      }
    },
    paint(ctx,oval,path,mood){
      ctx.translate(0,-.24);ctx.rotate(.194);
      for(let i=0;i<18;i++){
        const a=(i+.5)*tau/18, y=.978*sin(a);
        oval(.792*(1+.147*y)*cos(a)-.011,y,.011,.019,'#309c9d',a);
      }
      for(let i=0;i<16;i++){
        const a=i*tau/16;
        oval(.027+.338*cos(a),.096+.332*sin(a),.017,.023,i%4?'#ffb530':'#ffd16c',a);
      }
      ctx.translate(.027,.098);
      smile(ctx,oval,path,mood,.817);
    }
  };

  const mooncake={
    name:'流心月饼',shell:'#e47e18',chip:'#b44910',core:'#ffdb86',tint:'#ffedb9',
    sound:'wafer',liquid:['奶黄','#ffc82e','#df6517','#fff39a'],
    build(p){
      const n=16;
      p(0,.151,-.016,.892,.83,.32,'#b04c0b',{detail:40,power:.663});
      for(let i=0;i<n;i++){
        const a=i*tau/n, c=cos(a),s=sin(a);
        p(.831*c,.194+.745*s,.017,.191,.221,.234,'#c95a0a',{power:.756,detail:18});
        p(.831*c,.338+.745*s,.198,.184,.177,.163,'#ec8b1b',{power:.894,detail:16});
      }
      // Round medal with a deeply moulded, raised lotus rosette.
      p(0,.332,.244,.894,.818,.159,this.shell,{power:.68,body:true,detail:52});
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        p(-.308*sin(a),.332+.268*cos(a),.429,.097,.185,.05,'#ffb335',
          {rzAngle:a,taper:-.325,detail:16});
        p(-.298*sin(a),.332+.259*cos(a),.47,.033,.103,.014,'#de730a',
          {rzAngle:a,taper:-.3,detail:11});
        const b=a+PI/8;
        p(.493*sin(b),.332+.448*cos(b),.395,.055,.054,.04,'#ffba44',{detail:11});
      }
      p(0,.332,.448,.158,.146,.064,'#ffc653',{detail:26});
      p(0,.332,.507,.082,.074,.029,'#e27b13',{detail:15});
    },
    paint(ctx,oval,path){
      ctx.translate(0,-.332);ctx.scale(1,.907);
      function ring(radius,width,tint){
        ctx.beginPath();ctx.arc(0,0,radius,0,tau);
        ctx.strokeStyle=tint;ctx.lineWidth=width;ctx.stroke();
      }
      ring(.847,.039,'#b64e09');ring(.815,.027,'#ffbc47');
      ring(.578,.027,'#aa4204');ring(.55,.03,'#ffc249');
      const scroll='M-.141 -.7Q-.076 -.611 0 -.697Q.07 -.787 .138 -.7';
      for(let i=0;i<16;i++){
        ctx.rotate(tau/16);
        path(scroll,'#a84003',.051);
        ctx.save();ctx.translate(0,-.023);path(scroll,'#ffbd40',.029);ctx.restore();
        oval(0,-.789,.019,.016,'#ffdd8e');
      }
    }
  };

  const zongzi={
    name:'粽子',shell:'#50b649',chip:'#258359',core:'#fff8d8',tint:'#d4f4bb',
    sound:'wafer',animated:true,
    build(p){
      p(0,.253,0,.786,.952,.666,'#fff9d9',{taper:.617,power:.764,body:true,detail:54});
      for(let i=0;i<14;i++){
        const x=.303*cos(2.4*i),y=1.123-.92*x*x-.055*(i%2);
        p(x,y,.16+.065*sin(1.3*i),.075,.101,.077,i%2?'#fff9d6':'#fff2bd',
          {rzAngle:i*1.18,detail:11});
      }
      // Golden tie, with a pair of green leaf ends peeking out behind it.
      for(const k of [-1,1]){
        p(.799*k,-.293,-.023,.153,.277,.121,k<0?'#389f35':'#6dbd2e',
          {taper:.36,rzAngle:-1.032*k,detail:18});
        p(k*.146,-.308,.708,.163,.089,.069,'#ffba1d',
          {rzAngle:.39*k,power:.897,detail:16});
        p(k*.154,-.309,.765,.104,.032,.021,'#d57914',{rzAngle:.39*k,detail:12});
        p(.085*k,-.479,.685,.044,.157,.054,'#ffc93c',
          {rzAngle:k*.473,power:.72,detail:13});
      }
      p(0,-.367,.779,.1,.086,.074,'#ffce34',{power:.718,detail:19});
    },
    paint(ctx,oval,path,mood){
      // Leaf seams and fine veins follow the two overlapping diagonal folds.
      const leaf='M-1 -.341Q-.54 .071 .915 .395L1 1H-1Z';
      path(leaf,'#219655');
      for(let j=0;j<7;j++){
        ctx.save();ctx.translate(0,.042+.071*j);
        path('M-1 -.341Q-.54 .071 .915 .395',j%2?'#3caf48':'#6cc849',.018);
        ctx.restore();
      }
      path('M1 -.338Q.494 .061 -.995 .618V1H1Z','#54ba38');
      path('M1 -.338Q.494 .061 -.995 .618','#98df44',.042);
      for(let j=0;j<7;j++){
        ctx.save();ctx.translate(0,.074+.078*j);
        path('M1 -.338Q.494 .061 -.995 .618',j%2?'#409939':'#76ce46',.019);
        ctx.restore();
      }
      path('M-1 .281Q0 .449 1 .275','#985729',.09);
      path('M-1 .261Q0 .429 1 .255','#ffca38',.067);
      path('M-1 .245Q0 .413 1 .239','#fff093',.017);
      for(let j=0;j<16;j++)
        oval(.31*sin(j*5.137),-.749+.142*cos(j*1.754),.024,.05,'#f9dda3',j*1.68);
      ctx.translate(0,-.266);smile(ctx,oval,path,mood,1.135);
    }
  };
  return [skewer,yam,duckEgg,mooncake,zongzi];
})();
