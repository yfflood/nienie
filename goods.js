'use strict';
window.Goods = (() => {
  const {PI,sin,cos}=Math;
  const goose={
    name:'大白鹅',shell:'#fffbef',core:'#ffe39b',chip:'#ffaf2d',tint:'#ccf3ff',
    sound:'toy',cue:'goose',lift:.006,keepPaint:true,animated:true,coat:[.89,.72,.69],
    build(p) {
      const white=this.shell;
      // A stout goose in a little knotted red neckerchief.
      p(.082,-.243,0,.793,.462,.579,white,{power:.88,taper:.15,detail:34});
      p(.714,-.107,-.12,.237,.337,.188,white,{rzAngle:-.719,taper:.32});
      p(-.238,.283,-.031,.303,.582,.313,white,{power:.8});
      p(-.284,.759,.091,.498,.459,.424,white,{power:.92,body:true,detail:42});
      p(-.237,1.201,.014,.074,.142,.071,white,{rzAngle:-.52,taper:.29});
      p(-.137,1.175,.024,.065,.129,.054,white,{rzAngle:-.97,taper:.31});
      for(const k of [-1,1]) {
        p(k*.353,-.686,.118,.239,.109,.259,'#ffa112',{power:.72,ryAngle:k*.28});
      }
      p(.279,-.224,.433,.414,.241,.164,white,{rzAngle:.151,ryAngle:.28,taper:.09,detail:56,
        // Two shallow flutes pressed into the curved wing.
        relief(x,y,z){
          const crest=y+.12*(1-x*x);
          const taper=Math.min(1,Math.max(0,(x+.4)*2))*Math.min(1,z*3);
          return -.018*taper*(Math.exp(-96*(crest-.18)**2)+Math.exp(-96*(crest+.25)**2));
        }});
      p(-.271,.15,.077,.405,.109,.397,'#ee3b45',{power:.77,rzAngle:-.103});
      p(-.04,.09,.415,.117,.113,.094,'#ff5b46');
      p(.089,.035,.51,.091,.214,.055,'#ff3442',{power:.82,rzAngle:.982,taper:-.184});
      p(-.059,-.037,.51,.081,.163,.051,'#ea1833',{rzAngle:-.145,taper:.25});
      p(-.65,.606,.383,.285,.083,.174,'#f57519',{power:.82,jaw:true});
      p(-.661,.683,.396,.316,.103,.183,'#ffa311',{power:.84,rzAngle:.056});
      p(-.73,.714,.56,.025,.012,.01,'#994416');
    },
    paint(ctx,oval,path,mood){
      if(mood==='press'||mood==='joy')path('M-.397 -.793 Q-.32 -.896 -.244 -.793','#402228',.033);
      else if(mood==='blink')oval(-.32,-.8,.069,.014,'#402228');
      else {
        const g=ctx.createRadialGradient(-.314,-.777,.008,-.32,-.806,.085);
        g.addColorStop(0,'#884532');g.addColorStop(.47,'#492330');g.addColorStop(.9,'#281522');g.addColorStop(1,'#663349');
        oval(-.318,-.807,.077,.09,'#ba6f613a');oval(-.32,-.813,.07,.083,g);
        oval(-.34,-.843,.022,.024,'white');oval(-.30,-.79,.01,.011,'#fff7ee');
      }
      ctx.save();ctx.translate(-.152,-.678);ctx.scale(1,.52);
      const blush=ctx.createRadialGradient(0,0,.045,0,0,.127);
      blush.addColorStop(0,'#ff7c97');blush.addColorStop(.65,'#ff90a6d0');blush.addColorStop(1,'#ff91a100');
      oval(0,0,.127,.127,blush);ctx.restore();
      oval(-.191,-.687,.018,.008,'#ffe8ed',-.15);
    }
  };
  const clock={
    name:'小闹钟',shell:'#ff493c',core:'#fff3bd',chip:'#e74039',tint:'#ffe2bc',sound:'toy',cue:'bell',
    build(p){
      p(0,.127,0,.862,.838,.379,this.shell,{power:.979,detail:52});
      for(const k of [-1,1]){
        p(.47*k,-.614,-.01,.085,.22,.115,'#502c34',{power:.6,rzAngle:k*.55});
        p(.54*k,.772,-.04,.055,.278,.056,'#53323d',{power:.71,rzAngle:-k*.56});
        p(.606*k,.931,.054,.375,.211,.222,this.shell,{power:.804,rzAngle:-k*.572,taper:.29,detail:25});
        p(.735*k,1.139,.03,.065,.067,.072,'#ffc433');
      }
      p(0,1.004,-.072,.036,.195,.043,'#563030');
      p(0,1.192,-.061,.132,.074,.069,'#ffc226',{power:.51});
      p(0,.127,.28,.754,.745,.135,'#ffba27',{core:true,detail:47});
      p(0,.127,.349,.691,.681,.124,'#fff7da',{body:true,detail:46});
    },
    paint(ctx,oval,path){
      ctx.translate(0,-.127);
      for(let i=0;i<12;i++){
        ctx.rotate(PI/6);
        oval(0,-.555,i%3?.023:.037,i%3?.043:.068,i%3?'#8a5240':'#ef5142');
      }
      path('M-.295 -.165 L0 0 .272 -.373','#44242a',.065);
      path('M0 0 L.316 .282','#ff5947',.023);
      oval(0,0,.077,.077,'#ed3834');oval(-.021,-.03,.023,.015,'#ffc886');
    }
  };
  const soda={
    name:'汽水罐',shell:'#ff8518',core:'#ffffb1',chip:'#f7580d',tint:'#fff1c8',sound:'soda',cue:'fizz',lift:.012,
    build(p){
      p(0,.182,0,.636,.874,.633,this.shell,{body:true,power:.31,detail:62});
      for(const k of [-1,1])p(0,.182+k*.884,.01,.596,.092,.575,'#b0c6dc',{power:.49,detail:36});
      p(0,1.104,.163,.526,.028,.464,'#69839c',{power:.56,detail:24});
      p(.059,1.152,.061,.213,.07,.094,'#d2e6ee',{rzAngle:-.194,power:.68});
    },
    paint(ctx,oval,path){
      path('M-.69 .212 Q-.102 -.26 .656 -.022L.65 .388 Q-.044 .203 -.65 .67Z','#ffcf28');
      path('M-.695 -.318Q-.051 -.737 .652 -.588L.652 -.75 Q-.033 -.928 -.69 -.49Z','#fb5722');
      for(const [x,y,r] of [[.39,-.376,.072],[-.27,-.614,.038],[-.464,.319,.073],[.208,.305,.048],[.492,-.62,.029],[-.399,-.515,.023],[.423,.416,.069],[-.245,.438,.03]]){
        oval(x,y,r,r,'#fff9ba');oval(x,y,r*.7,r*.7,'#ff9c18');
      }
      ctx.translate(-.023,-.123);ctx.rotate(-.329);
      oval(0,0,.358,.361,'#fffdf2');oval(0,0,.324,.324,'#ffd639');
      oval(0,0,.292,.292,'#ff8514');
      for(let j=0;j<8;j++){ctx.rotate(PI/4);path('M0 0V-.292','#fff9d9',.024);}
      oval(0,0,.041,.041,'#fff');
      oval(.191,-.345,.123,.054,'#309f3d',-.42);
    }
  };
  const game={
    name:'游戏机',shell:'#9971fa',core:'#ffe5f3',chip:'#8a4dd0',tint:'#e9d9ff',sound:'toy',cue:'pixel',
    build(p){
      p(0,.222,0,.71,.985,.271,this.shell,{power:.28,detail:52});
      p(0,.548,.276,.588,.49,.105,'#393960',{power:.255,detail:37});
      p(0,.548,.341,.501,.383,.076,'#96edcb',{power:.216,body:true,detail:48});
      p(-.361,-.276,.302,.214,.076,.065,'#392853',{power:.43});
      p(-.361,-.276,.305,.076,.218,.065,'#392853',{power:.43});
      for(const k of [-1,1]){
        p(.357+k*.131,-.272+.064*k,.313,.113,.114,.07,k===1?'#ff4f82':'#ffbd31');
        p(.092*k,-.572,.273,.064,.027,.041,'#473155',{rzAngle:.2,power:.62});
      }
    },
    paint(ctx,oval,path){
      const map=['0110110','1111111','1111111','0111110','0011100','0001000'];
      for(let y=0;y<6;y++)for(let x=0;x<7;x++)if(map[y][x]==='1'){
        ctx.fillStyle=(x===1&&y===1)?'#fff3c1':y>2?'#ef3965':'#ff6483';
        ctx.fillRect((x-3.5)*.076,(y-3)*.076-.545,.077,.077);
      }
      for(const x of [-.366,.366]){oval(x,-.55,.06,.017,'#fffde3');oval(x,-.55,.017,.06,'#fffde3');}
    }
  };
  const camera={
    name:'拍立得',shell:'#5dbbdc',core:'#ffdcff',chip:'#1ca2ba',tint:'#d3f6ff',sound:'toy',cue:'camera',lift:-.062,zoom:1.018,
    build(p){
      p(0,.217,0,1.014,.642,.36,this.shell,{power:.352,detail:48});
      p(0,.614,.01,1,.314,.36,'#fff6dd',{power:.41,core:true,detail:40});
      p(.6,.95,-.023,.19,.101,.203,'#ff4f5c',{power:.52});
      p(-.64,.644,.327,.215,.152,.069,'#3b3756',{power:.43});
      p(-.64,.644,.384,.156,.091,.063,'#96e0ff',{power:.41});
      p(.755,.614,.368,.091,.09,.054,'#ff5c47');
      for(let j=0;j<4;j++)p(-.776+j*.075,.083,.347,.041,.247,.031,['#ff6565','#ffc539','#60df90','#8d82ff'][j],{power:.39,detail:14});
      p(.079,.214,.365,.495,.493,.22,'#fff3d9',{detail:40,core:true});
      p(.079,.214,.529,.411,.412,.129,'#464263',{detail:40,core:true});
      p(.079,.214,.61,.328,.326,.141,'#282854',{detail:36,core:true});
      p(.137,.135,.712,.206,.169,.037,'#5457b8',{detail:24,core:true});
      p(-.036,.352,.76,.088,.094,.036,'#f4ffff');
      p(.128,.087,.753,.075,.041,.019,'#7acff4',{rzAngle:.212});
      p(.25,.215,.741,.033,.034,.022,'#f4ffff');
    }
  };
  return [goose,clock,game,camera,soda];
})();
