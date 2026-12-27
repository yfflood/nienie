'use strict';
window.Planets = (()=>{
  const {cos,sin,sqrt,PI}=Math;
  const ink='#362345', pearl='#fffef5';

  function twinkle(ctx,path,x,y,r,tint){
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    path('M0 -1Q.12 -.12 .8 0Q.12 .12 0 1Q-.12 .12 -.8 0Q-.12 -.12 0 -1Z',tint);
    ctx.restore();
  }

  function smile(ctx,oval,path,mood,x,y,size){
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    for(const side of [-1,1]){
      ctx.save();ctx.translate(.239*side,0);
      oval(.111*side,.085,.089,.049,'#ff7094',.08*side);
      oval(.099*side,.068,.022,.009,'#ffdbe6',-.28);
      if(mood==='press')path('M-.065 .01Q0 -.086 .065 .01',ink,.033);
      else if(mood==='blink')path('M-.064 0Q0 .026 .064 0',ink,.028);
      else{
        oval(0,0,.075,.092,ink);
        oval(.009,.048,.045,.027,'#794071');
        oval(-.023,-.037,.026,.028,pearl);
        oval(.029,.024,.013,.013,pearl);
      }
      ctx.restore();
    }
    if(mood==='press'){
      oval(0,.069,.045,.052,ink);oval(0,.087,.032,.022,'#ff89ac');
    }else{
      path('M-.077 .042Q0 .08 .077 .042C.062 .164-.062 .164-.077 .042Z',ink);
      oval(0,.099,.044,.019,'#ff879f');
      path('M-.077 .042Q0 .08 .077 .042C.062 .164-.062 .164-.077 .042Z',ink,.017);
    }
    ctx.restore();
  }

  const tilt=.469, incline=-1.241, cy=.21;
  const saturn={
    name:'彩虹星球',shell:'#ff9fc6',core:'#ffdfef',chip:'#be80fc',tint:'#ffe2f2',
    sound:'toy',rainbow:true,animated:true,lift:.03,
    build(p){
      p(0,cy,0,.782,.782,.782,this.shell,{body:true,detail:59});
      // The parallel tori straddle the tilted equator. Depth testing hides
      // the far half behind the sphere and brings the near half over it.
      for(const [radius,tube,depth,color] of [
        [.875,.046,.04,'#c08bff'],[.969,.064,.058,'#ffbc31'],
        [1.053,.031,.027,'#ffefad'],[1.109,.041,.034,'#ff77ad']
      ]){
        p(0,cy,0,tube,tube,depth,color,
          {ring:radius,rxAngle:incline,rzAngle:tilt,detail:41});
      }
      // A tiny star bead and pearl sit directly on the outer orbit.
      const at=a=>[1.104*(cos(a)*cos(tilt)-sin(a)*cos(incline)*sin(tilt)),
        cy+1.104*(cos(a)*sin(tilt)+sin(a)*cos(incline)*cos(tilt)),1.104*sin(a)*sin(incline)];
      const [x,y,z]=at(-.48);
      for(let j=0;j<5;j++){
        const a=j*PI*.4-.18;
        p(x-.047*sin(a),y+.047*cos(a),z+.042,.033,.073,.035,'#ffcb25',
          {rzAngle:a,taper:.29,detail:11});
      }
      p(x,y,z+.069,.055,.056,.043,'#ffdb38',{detail:11});
      p(x-.022,y+.024,z+.109,.015,.013,.009,pearl,{detail:6});
      p(...at(-2.58),.074,.074,.075,'#89fcf5',{detail:17});
    },
    paint(ctx,oval,path,mood){
      ctx.translate(0,-cy);
      ctx.save();ctx.rotate(-tilt);
      // The bands bow towards the viewer and follow the slant of the rings.
      const stripes=ctx.createRadialGradient(0,-1.76,.97,0,-1.76,2.55);
      for(const [s,color] of [
        [0,'#ff3582'],[.13,'#ff5788'],[.20,'#ff8942'],[.27,'#ffb522'],
        [.34,'#ffe431'],[.4,'#fff073'],[.48,'#83ed7b'],[.55,'#29e9bd'],
        [.61,'#30d9fe'],[.71,'#4281ff'],[.83,'#9a5af9'],[.94,'#de68ef'],[1,'#ff8bc0']
      ])stripes.addColorStop(s,color);
      ctx.globalAlpha=.86;
      ctx.fillStyle=stripes;ctx.fillRect(-1,-1,2,2);
      ctx.globalAlpha=1;
      ctx.beginPath();ctx.ellipse(0,0,.995,.337,0,0,PI);
      ctx.strokeStyle='#71339752';ctx.lineWidth=.157;ctx.stroke();
      ctx.restore();
      const rim=ctx.createRadialGradient(-.21,-.29,.4,0,0,.795);
      rim.addColorStop(0,'#68236700');rim.addColorStop(.86,'#60257445');rim.addColorStop(1,'#ffe3f8a6');
      oval(0,0,.8,.8,rim);
      for(const [x,y,r] of [[-.454,-.269,.061],[.366,-.382,.047],[.127,-.513,.07],
        [-.557,.17,.042],[.267,.444,.056],[-.068,.547,.028]])twinkle(ctx,path,x,y,r,pearl);
      for(const [x,y] of [[.549,-.298],[.364,.334],[-.372,-.357],[-.091,-.451],[-.182,.503]])
        oval(x,y,.016,.016,'#fff6c8');
      path('M-.623 -.295Q-.568 -.43 -.421 -.525','#fffbe7cf',.037);
      oval(-.345,-.566,.034,.02,pearl,-.47);
      smile(ctx,oval,path,mood,-.056,-.108,1);
    }
  };

  const r=.895, equator=.1;
  const earth={
    name:'小地球',shell:'#237dff',core:'#c6fffe',chip:'#35cacf',tint:'#c6fff1',
    sound:'candy',animated:true,lift:.14,zoom:1.056,
    build(p){
      p(0,equator,0,r,r,r,this.shell,{body:true,detail:63});
      // Cloud puffs sit on the globe's surface at their own longitudes.
      for(const [x,y,s] of [[-.697,.376,.9],[.575,.512,1],[-.528,-.524,.75],[.742,-.332,.77]]){
        for(const [u,v,w,h] of [[-.144,0,.109,.066],[-.036,.033,.103,.104],
          [.075,.025,.088,.086],[.156,-.008,.091,.059],[0,-.024,.169,.051]]){
          const a=x+u*s,b=y+v*s,z=sqrt(Math.max(.01,r*r-a*a-b*b));
          p(a,equator+b,z+.008,w*s,h*s,.093*s,pearl,{detail:14});
        }
      }
    },
    paint(ctx,oval,path,mood){
      ctx.translate(0,-equator);
      const water=ctx.createRadialGradient(-.322,-.383,.17,0,0,r);
      water.addColorStop(0,'#7deeffba');water.addColorStop(.55,'#15c1ff72');
      water.addColorStop(.91,'#0044ca33');water.addColorStop(1,'#72fdfa9c');
      oval(0,0,.91,.91,water);
      const grass=ctx.createLinearGradient(0,-.82,.122,.716);
      grass.addColorStop(0,'#c9f369');grass.addColorStop(.37,'#74e97a');
      grass.addColorStop(.78,'#32d89c');grass.addColorStop(1,'#a0ef76');
      // A stylised Pacific view, including the east Asian islands, the
      // curved coast of the Americas, Australia and the two ice caps.
      for(const d of [
        'M-.99 .153L-.94 -.717L-.51 -.888Q-.323 -.72 -.214 -.706L-.04 -.732Q.042 -.725 -.04 -.642L-.144 -.605Q-.142 -.525 -.256 -.5L-.375 -.437Q-.475 -.443 -.408 -.341Q-.373 -.265 -.473 -.228L-.536 -.149Q-.545 -.07 -.608 -.11L-.704 -.17L-.676 -.039Q-.58 .05 -.65 .129L-.743 .056Q-.792 -.025 -.843 .082L-.874 .197Z',
        'M.056 -.771Q.169 -.779 .227 -.705L.37 -.68Q.42 -.6 .544 -.652L.854 -.62L.947 -.089Q.858 -.147 .823 -.077L.769 .009Q.719 .064 .677 -.019L.593 -.111Q.477 -.197 .457 -.31Q.452 -.389 .388 -.399L.234 -.501Q.236 -.562 .171 -.578Q.082 -.654 .122 -.683Z',
        'M.715 .085Q.824 -.004 .932 .094L.863 .508L.616 .806Q.527 .776 .611 .68L.648 .542Q.672 .475 .582 .396Q.497 .32 .557 .239L.687 .19Z',
        'M-.655 .369Q-.634 .296 -.51 .289L-.445 .226Q-.385 .199 -.344 .281Q-.28 .329 -.23 .239Q-.202 .226 -.193 .335L-.142 .417Q-.121 .481 -.206 .569L-.29 .61Q-.337 .604 -.385 .552Q-.412 .505 -.535 .541Q-.604 .563 -.619 .491Z'
      ]){
        path(d,'#0b77b966',.089);path(d,'#84eff2',.051);path(d,'#fff4a6',.022);path(d,grass);
      }
      for(const [x,y,w,h,a] of [[-.313,-.303,.021,.068,.56],[-.402,.15,.075,.031,.23],
        [-.566,.115,.065,.037,.67],[-.275,.187,.056,.024,.145],[-.033,.577,.025,.065,.64],
        [.019,.525,.021,.042,.21],[.561,.054,.029,.084,-.64],[.225,-.429,.04,.019,.56]])
        oval(x,y,w,h,'#a4ee69',a);
      path('M-.617 -.9Q-.386 -.723 -.193 -.804Q-.085 -.854 .014 -.806Q.31 -.769 .428 -.9Z',pearl);
      path('M-.601 .91Q-.445 .729 -.253 .776Q-.165 .802 -.05 .748Q.114 .7 .196 .76L.387 .78L.57 .91Z',pearl);
      for(const [x,y] of [[-.63,-.275],[.363,.328],[.106,.545],[.429,-.208],[-.039,-.456]]){
        path(`M${x} ${y}q.026 .027 .057 0q.025 .024 .053 0`,'#a2f8ff',.015);
      }
      smile(ctx,oval,path,mood,.013,-.029,1.18);
    }
  };
  return [saturn,earth];
})();
