'use strict';
window.Produce = (() => {
  const {sin,cos,PI,abs,pow}=Math;
  // Place a whole bunch of parts in a tilted local frame.
  function tilted(piece,a,x0,y0) {
    const c=cos(a),s=sin(a);
    return (x,y,z,rx,ry,rz,color,opts={})=>{
      piece(x0+x*c-y*s,y0+x*s+y*c,z,rx,ry,rz,color,
        {...opts,rzAngle:a+(opts.rzAngle||0)});
    };
  }

  const melonAngle=-.107;
  const watermelon={
    name:'西瓜',shell:'#ff3552',core:'#fff4bf',chip:'#db2746',tint:'#ffddd9',sound:'fruit',zoom:1,lift:0,
    build(piece) {
      const p=tilted(piece,melonAngle,.058,.211);
      // All three concentric wedges meet at the apex. The lower arcs stay exposed.
      const cut={power:.60,taper:.839,detail:44};
      p(0,.188,.13,.593,.766,.253,'#ff3552',{...cut,body:true});
      p(0,.112,-.055,.65,.841,.234,'#efffb3',cut);
      p(0,.036,-.218,.707,.913,.22,'#90df43',cut);
      p(0,-.007,-.375,.741,.956,.193,'#139958',cut);
    },
    paint(ctx,oval,path) {
      ctx.save();
      ctx.translate(.058,-.211);ctx.rotate(-melonAngle);
      // The dark pips lean away from the middle of the wedge.
      const pips=[[0,.458],[-.2,.248],[.2,.235],[-.468,.005],[-.046,.034],[.426,.009],
        [-.575,-.18],[-.237,-.207],[.187,-.208],[.563,-.165]];
      for (const [x,y] of pips) {
        ctx.save();ctx.translate(x,-y);ctx.rotate(-x*.89);
        path('M0 -.084 C-.026 -.074 -.055 -.008 -.049 .031 Q-.043 .077 0 .075 Q.05 .073 .049 .024 Q.045 -.035 0 -.084','#ca113b86');
        path('M0 -.071 C-.019 -.057 -.047 -.004 -.042 .03 C-.036 .08 .039 .079 .042 .029 Q.046 -.017 0 -.071','#49202e');
        oval(-.014,.006,.009,.018,'#fff4b5b5',.23);
        ctx.restore();
      }
      for(const [x,y] of [[-.259,.055],[.278,.11],[-.37,-.25],[.013,-.079],[.392,-.27]])
        oval(x,-y,.016,.032,'#ffded3',x*.97);
      ctx.restore();
    }
  };

  const strawberry={
    name:'草莓',shell:'#ff173d',core:'#fff3e2',chip:'#dd1948',tint:'#ffd6e0',sound:'fruit',zoom:1.04,lift:0,
    build(piece) {
      const p=tilted(piece,-.157,-.035,.075);
      const power=.88, taper=-.423;
      p(0,0,0,.795,.861,.758,'#ff173d',{power,taper,detail:54});
      // Follow the actual superellipsoid surface so even the outside seeds sit flush.
      const sp=x=>Math.sign(x)*pow(abs(x),power);
      for(const [row,count] of [3,4,5,6,6,5].entries()) {
        const y=-.742+row*.262;
        const h=pow(1-pow(abs(y),2/power),power*.5)*(1-taper*y);
        for(let j=0;j<count;++j) {
          const phi=(j-(count-1)*.5)*2.14/count+(row%2?.046:-.061);
          const x=sp(sin(phi))*h,z=sp(cos(phi))*h;
          p(x*.795,y*.861,z*.758,.031,.06,.027,'#ffe399',{
            detail:9,taper:.14,ryAngle:phi,rxAngle:.262-y*.87,rzAngle:x*.11});
        }
      }
      for(let j=0;j<7;j++) {
        const dir=(j+.15)*2*PI/7, z=cos(dir);
        p(.346*sin(dir),.856-.152*z,.302+.333*z,.182,.385,.076,
          ['#79c62e','#429c20','#85d132'][j%3],
          {ryAngle:dir,rxAngle:1.85+.26*z,taper:.45,power:.88,detail:19});
      }
      p(-.041,.96,.127,.076,.196,.066,'#4ca820',{rzAngle:.27,taper:.22});
      p(-.088,1.144,.131,.053,.022,.053,'#b7df51',{rzAngle:.27});
    },
    paint(){}
  };

  const carrotAngle=-.63;
  const carrot={
    name:'胡萝卜',shell:'#ff831e',core:'#fff2a4',chip:'#eb6516',tint:'#ffe1bd',sound:'fruit',zoom:1.025,lift:-.013,
    build(piece) {
      const p=tilted(piece,carrotAngle,-.09,.2);
      p(0,-.25,0,.448,.942,.435,'#ff831e',{body:true,power:.742,taper:-.79});
      // Five leaf lobes grow from the same point at the shoulder.
      for(const [direction,length,width,z,col] of [
        [.57,.25,.127,-.126,'#48af35'],[-1.54,.325,.142,-.12,'#55b62c'],
        [-.075,.285,.151,.024,'#7ad428'],[-1.066,.344,.141,.067,'#81d433'],
        [-.553,.323,.165,.17,'#46b234']
      ]) {
        const u=-sin(direction),v=cos(direction);
        piece(.285+u*length*.92,.703+v*length*.92,z,width,length,.096,col,
          {rzAngle:direction,taper:-.26,power:.91});
        piece(.285+u*length*.59,.703+v*length*.59,z+.087,.021,length*.64,.019,
          '#a6df39',{rzAngle:direction,taper:.32,detail:10});
      }
    },
    paint(ctx,oval,path) {
      ctx.save();ctx.translate(-.09,-.2);ctx.rotate(-carrotAngle);
      const stripes=[
        [-.355,-.409,.136],[-.438,-.344,.096],[.325,-.242,.189],
        [-.404,-.021,.179],[.255,.072,.095],[.203,.133,.145],
        [-.225,.341,.102],[.115,.533,.085],[-.103,.776,.066]
      ];
      for(const [x,y,r] of stripes) {
        ctx.save();ctx.translate(x,y);
        ctx.rotate(-.3*x);ctx.scale(r,.023);
        oval(0,.94,.94,.63,'#fff276b8');
        oval(0,0,1,1,'#d94615a9');ctx.restore();
      }
      ctx.restore();
    }
  };

  const corn={
    name:'玉米',shell:'#ffcc2c',core:'#fff4c4',chip:'#f8a517',tint:'#fff1af',sound:'fruit',
    detachable:'corn',zoom:1,lift:0,
    build(piece) {
      const frame=tilted(piece,.82,-.038,.424);
      const size=1.11;
      const p=(x,y,z,w,h,d,...material)=>frame(size*x,size*y,size*z,size*w,size*h,size*d,...material);
      // The pale cob and its dimpled seats stay in place as each of the
      // eight files is picked. All rows wrap around the entire cob.
      p(0,.084,0,.325,.819,.325,'#ffeab6',{taper:.045,power:.46,radialPower:1,detail:32});
      const gold=['#ffdb34','#ffbc14','#ffcb0e','#ffdf48','#ffce1b','#ffb518','#ffdc22'];
      const groove=(x,y)=>-.022*Math.exp(-11*(x+.07)**2-7*(y-.38)**2);
      for(let row=0;row<6;row++){
        const y=.755-row*.248;
        const radius=[.265,.35,.384,.396,.394,.372][row];
        const seat=[.263,.311,.319,.325,.330,.311][row];
        const slope=[-.52,-.128,-.045,0,.036,.091][row];
        for(let slot=0;slot<8;slot++){
          const socket=8*row+slot;
          const a=(slot+.5)*PI/4+.025*sin(row*1.82)+.012*cos(4.8*socket);
          const u=sin(a),v=cos(a),h=y+.005*sin(2.13*socket);
          const angles={ryAngle:a,rxAngle:slope};
          p(u*seat,h,v*seat,.021,.016,.018,'#fff2c5',
            {...angles,detail:10,ring:seat*.228});
          p(u*seat,h,v*seat,.062,.055,.007,'#eabc75',
            {...angles,detail:7,power:.82});
          const color=gold[(row*row+slot*3+(row%4)*slot)%gold.length];
          const tip=row===0;
          const thickness=(tip?.158:.141)+.005*sin(socket*3.3);
          p(u*radius,h,v*radius,radius*.421+.003,tip?.152:.131,thickness,color,{
            ...angles,socket,power:tip?.68:.54,radialPower:.66,taper:tip?.26:.028,
            detail:14,core:true,relief:groove});
        }
      }
      // Flared husks frame the last row without covering its centres.
      p(0,-.829,0,.143,.179,.143,'#91bb26',{power:.68,detail:15});
      p(0,-.998,0,.112,.02,.112,'#ccdf6c',{power:.79,detail:10});
      for (const k of [-1,1]) {
        p(k*.443,-.525,0,.121,.635,.161,'#3aa539',
          {rzAngle:-k*.825,taper:.54,detail:21});
        for(const side of [-1,1]){
          p(k*.317,-.726,side*.283,.195,.494,.136,k*side<0?'#71c720':'#9dd62b',
            {rzAngle:-k*1.041,taper:.53,detail:22});
          p(k*.324,-.72,side*.411,.017,.288,.013,k*side<0?'#a7da38':'#cdec58',
            {rzAngle:-k*1.041,taper:.49,detail:10});
        }
        p(k*.057,-.759,k*.335,.169,.25,.087,'#56b832',
          {rzAngle:-k*.364,taper:.55,detail:18});
      }
    },
    paint(){}
  };

  const tomato={
    name:'番茄',shell:'#fe3919',core:'#ffe088',chip:'#f42520',tint:'#ffded0',sound:'fruit',zoom:1.035,lift:.007,
    build(piece) {
      const p=tilted(piece,.092,0,.014);
      p(0,0,0,.981,.792,.822,'#fe3919',{power:.89,taper:-.048,body:true});
      // Star-shaped calyx with broad curled leaves at the front.
      for(let j=0;j<6;j++) {
        const dir=(j+.32)*2*PI/6, dx=sin(dir), dz=cos(dir);
        p(.34*dx,.795-.154*dz,.175+.355*dz,.144,.409,.069,
          ['#79ca26','#4dab23','#86d035'][j%3],
          {ryAngle:dir,rxAngle:1.894+.376*dz,taper:.708,power:.876,detail:19});
      }
      p(.021,.877,.188,.079,.164,.074,'#499d20',{rzAngle:-.212,taper:.148});
      p(.103,1.062,.187,.066,.135,.061,'#58af20',{rzAngle:-.611,power:.73});
      p(.176,1.171,.19,.055,.023,.054,'#b7d240',{rzAngle:-.611});
    },
    paint(ctx,oval) {
      // A few dew beads along the outer shoulder, under the glaze.
      for(const [x,y,r] of [[.591,-.265,.056],[.668,-.192,.024],[-.583,.229,.035]]) {
        oval(x,y,r,r*1.13,'#d61e0b77');
        oval(x,y-r*.12,r*.88,r*.96,'#ff6645');
        oval(x-r*.29,y-r*.48,r*.34,r*.31,'#fff7dc');
        oval(x+r*.3,y+r*.44,r*.28,r*.146,'#ffa776');
      }
    }
  };
  return [watermelon,strawberry,carrot,corn,tomato];
})();
