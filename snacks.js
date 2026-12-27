'use strict';
window.Snacks = (() => {
  const {sin,cos,PI,sqrt,pow} = Math;
  const sprinkles=['#fffbc4','#44dccd','#ffce24','#ac56df','#fff7ee','#f9435c'];

  const burger = {
    name:'汉堡', shell:'#f99c2e', core:'#fff3bf', chip:'#e47c1c', tint:'#ffedae', sound:'wafer', zoom:1.01, lift:.032,
    build(p) {
      // Toasted crown, sesame seeds and a smaller, flatter heel.
      p(0,.697,0,.918,.437,.824,'#f99c2e',{power:.77,taper:.22,detail:40});
      p(0,-.545,0,.917,.222,.82,'#f99c2e',{power:.64,taper:-.09,detail:30});
      const exponent=2/.77;
      for (let row=0;row<3;row++) {
        const yn=[.787,.401,.054][row], count=[4,6,5][row];
        const r=pow(1-pow(yn,exponent),1/exponent)*(1-.22*yn);
        for(let j=0;j<count;j++) {
          const xn=((j+.5)/count*2-1)*.955;
          const z=.824*r*pow(1-pow(Math.abs(xn),exponent),1/exponent);
          p(xn*.918*r,.697+.437*yn,z,.025,.056,.025,'#fff4b5',
            {detail:8,ryAngle:xn*.92,rxAngle:-yn*1.12,rzAngle:sin((j+row*3)*5.17)*1.08,taper:.14});
        }
      }
      p(0,-.225,.022,.973,.205,.878,'#8a381b',{power:.66,core:true,detail:32});
      p(0,-.043,.027,1.004,.095,.919,'#ffbf08',{power:.69,detail:32});
      for(const [x,y,z,w,h] of [[-.51,-.136,.79,.165,.128],[.263,-.121,.898,.224,.185],[.743,-.092,.596,.137,.106]])
        p(x,y,z,w,h,.068,'#ffbf08',{taper:-.51,power:.77,ryAngle:x,detail:14});
      p(0,.105,.018,.941,.116,.877,'#ef3826',{power:.56,core:true,detail:32});
      p(0,.268,0,.945,.085,.897,'#66bc0e',{detail:28});
      for(let i=0;i<11;i++){
        const a=(i-5)*.304;
        p(.91*sin(a),.27+.019*cos(i*3.9),.814*cos(a),.209,.092,.182,
          i%2?'#85d918':'#98e627',{power:.82,ryAngle:a,rzAngle:.263*cos(i*2.41),detail:13});
      }
    }
  };

  const doughnut = {
    name:'甜甜圈', shell:'#ff77ae', core:'#ffe7a7', chip:'#fa518f', tint:'#ffe1f0', sound:'wafer', zoom:1, lift:0, ring:true,
    build(p){
      const R=.645, cy=.217;
      p(0,cy,-.011,.368,.368,.363,'#df7e25',{ring:R,detail:44});
      p(0,cy,.217,.337,.337,.203,'#ff77ae',{ring:R,core:true,detail:44});
      // Sugar sticks stand proud of the icing and follow the curve of the ring.
      for(let i=0;i<28;i++) {
        const a=(i+.38)*2*PI/28+.034*sin(i*31.812);
        const delta=sin(i*2.51)*.186, r=R+delta;
        const z=.217+.203*sqrt(1-(delta/.337)**2);
        p(cos(a)*r,cy+sin(a)*r,z,.027,.068,.024,sprinkles[i%sprinkles.length],
          {rzAngle:a+.98*cos(3.68*i),power:.76,detail:8});
      }
      for(let i=0;i<9;i++) {
        const a=(i+.52)*2*PI/9, r=R+.24*cos(2.73*i);
        const z=.217+.201*sqrt(1-((r-R)/.337)**2);
        p(cos(a)*r,cy+sin(a)*r,z,.033,.033,.032,'#fff4c3',{detail:8});
      }
    }
  };

  const toast = {
    name:'烤吐司', shell:'#e88e32', core:'#fff4bf', chip:'#cb6717', tint:'#ffe7be', sound:'wafer', zoom:1.02, lift:.044,
    build(p) {
      p(0,.028,0,.778,.79,.252,'#cd611a',{power:.31,body:true,detail:42});
      p(0,.611,-.025,.923,.489,.278,'#cd611a',{power:.675,body:true,detail:42});
      p(.055,.196,.29,.258,.202,.072,'#ffe349',{power:.35,rzAngle:.282,detail:24});
      p(.055,.207,.339,.243,.186,.051,'#ffef7e',{power:.36,rzAngle:.282,detail:20});
    },
    paint(ctx,oval,path) {
      const crumb=ctx.createRadialGradient(0,-.216,.15,0,-.216,.935);
      crumb.addColorStop(0,'#ffe7a9');crumb.addColorStop(.65,'#ffd88c');crumb.addColorStop(1,'#f1a649');
      const slice='M-.67 -.355C-.925 -.497 -.871 -.97 -.289 -.977Q0 -.99 .289 -.977C.871 -.97 .925 -.497 .67 -.355L.67 .469Q.67 .646 .466 .646H-.466Q-.67 .646 -.67 .469Z';
      path(slice,crumb);path(slice,'#f5b154',.023);
      for(const [x,y,r] of [[-.52,-.67,.044],[-.358,-.739,.023],[.406,-.786,.04],[.541,-.678,.023],[-.5,-.384,.024],[.48,.441,.032],[-.398,.42,.039],[-.535,.296,.019],[.514,-.353,.025],[.36,.5,.018]])
        oval(x,y,r,r*.812,'#df8f36a9',sin(x*14));
      const syrup='M-.453 -.358C-.29 -.47 .067 -.564 .278 -.579S.551 -.422 .389 -.369L-.359 -.107C-.607 -.021 -.49 .151 -.34 .105L.468 -.121C.565 -.148 .578 .01 .47 .06L-.18 .298';
      path(syrup,'#c65a0b',.096);
      path(syrup,'#f49610',.067);
      path('M-.44 -.373 Q-.219 -.456 -.099 -.477M.411 -.119L.473 -.134M-.344 .093L-.211 .054','#ffce47',.019);
    }
  };

  const iceCream = {
    name:'冰淇淋', shell:'#ff8ab5', core:'#fff2c5', chip:'#fc6498', tint:'#d3f7f8', sound:'wafer', zoom:1.02, lift:0,
    build(p) {
      p(0,-.226,0,.324,.565,.323,'#e99835',{body:true,power:.53,taper:-.878,detail:38});
      p(0,.224,0,.55,.099,.545,'#edaa48',{power:.74,detail:26});
      p(0,.602,0,.724,.581,.643,'#ff8ab5',{core:true,power:.928,detail:36});
      for(let j=-4;j<=4;j++) {
        const a=j*.368;
        p(.611*sin(a),.314+.031*cos(j*2.2),.502*cos(a),.17,.112,.152,
          '#ff8ab5',{core:true,ryAngle:a,detail:14});
      }
      // Chocolate sauce, cherry and a striped wafer roll.
      p(0,.957,.121,.526,.202,.434,'#77351e',{taper:.313,power:.89,detail:32});
      for(const [x,y,z,r,h] of [[-.396,.823,.457,.071,.173],[-.121,.824,.591,.099,.117],[.168,.781,.589,.077,.166],[.381,.87,.457,.061,.099]])
        p(x,y,z,r,h,.052,'#77351e',{rxAngle:-.517,power:.84,detail:15});
      p(-.123,1.158,.229,.151,.164,.14,'#fc2543',{detail:21});
      for(let j=0;j<5;j++){
        const a=.56, t=.089*j;
        p(.386+t*sin(a),.958+t*cos(a),-.118,.091,.063,.089,j%2?'#b35524':'#ffe19c',
          {rzAngle:-a,power:.54,detail:12});
      }
      for(let j=0;j<10;j++){
        const x=.563*sin(j*2.41), y=.476+.184*(j%3)*.5;
        const z=.645*sqrt(1-(x/.724)**2-((y-.602)/.581)**2);
        p(x,y,z,.019,.048,.022,sprinkles[j%6],{detail:8,rzAngle:j*2.65,power:.79});
      }
    },
    paint(ctx,oval,path) {
      for(const sign of [-1,1])for(let j=-3;j<=4;j++) {
        const y=j*.247;
        const line='M-.65 '+(y-.65*sign)+'L.65 '+(y+.65*sign);
        path(line,'#b95b19',.045);path(line,'#ffcc6f',.024);
      }
    }
  };

  const egg = {
    name:'荷包蛋', shell:'#fff9e8', core:'#ffcf60', chip:'#f8c35b', tint:'#fff2be', sound:'wafer', zoom:.988, lift:.014,
    build(p) {
      // Each lobe has a browned edge beneath a pale, rounded white.
      const edges=[
        [-.437,.535,.579,.472,-.646],[.244,.645,.654,.526,-.3],[.638,.075,.457,.536,.214],
        [.356,-.189,.551,.506,-.04],[-.22,-.231,.578,.539,.354],[-.663,.003,.45,.441,-.242]
      ];
      p(0,.148,.104,.925,.834,.131,'#fff9e8',{power:.859,detail:36});
      for(const [x,y,w,h,a] of edges) {
        p(x,y,-.084,w,h,.096,'#edac43',{rzAngle:a,detail:20});
        p(x,y,-.007,w-.025,h-.027,.159,'#fff9e8',{rzAngle:a,detail:22});
      }
      p(.041,.211,.228,.537,.52,.412,'#ffae00',{core:true,detail:36});
      for(const [x,y,a] of [[-.596,.595,.41],[-.674,.461,-.39],[.626,-.149,-.642],[.555,-.252,.482],[-.191,-.494,.925]]){
        const r=(x/.925)**2+((y-.148)/.834)**2;
        const z=.104+.131*sqrt(Math.max(.042,1-r));
        p(x,y,z,.031,.072,.019,'#58b52b',{power:.462,rzAngle:a,detail:8});
      }
    }
  };
  return [burger,doughnut,toast,iceCream,egg];
})();
