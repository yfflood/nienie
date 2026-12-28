'use strict';
window.Goods = (() => {
  const {PI}=Math;
  const goose={
    name:'大白鹅',shell:'#fffbef',core:'#ffe39b',chip:'#ffaf2d',tint:'#ccf3ff',
    sound:'toy',cue:'goose',lift:.006,keepPaint:true,animated:true,coat:[.89,.72,.69],
    // Mirror the live expression onto the far cheek of the turned head.
    sidePrint:[.46,-.89,-.001,-.46],
    build(p) {
      const white=this.shell;
      // A stout goose in a little knotted red neckerchief.
      p(.082,-.243,0,.793,.462,.579,white,{power:.88,taper:.15,detail:34});
      p(.714,-.107,-.057,.237,.337,.188,white,{rzAngle:-.719,taper:.32});
      p(-.238,.283,-.031,.303,.582,.313,white,{power:.8});
      p(-.284,.759,.091,.498,.459,.424,white,{power:.92,body:true,detail:42});
      p(-.237,1.201,.014,.074,.142,.071,white,{rzAngle:-.52,taper:.29});
      p(-.137,1.175,.024,.065,.129,.054,white,{rzAngle:-.97,taper:.31});
      for(const k of [-1,1]) {
        p(.015+k*.338,-.674,k*.194,.25,.122,.235,'#ffa112',{power:.72,ryAngle:.26+k*.14});
        // Turn the fluted surface outwards on both wings.
        p(.279,-.224,k*.47,.424,.25,.18,white,{rzAngle:.151,rxAngle:k<0?PI:0,ryAngle:k*.28,taper:k*.09,detail:44,
          relief(x,y,z){
            const crest=k*y+.12*(1-x*x);
            const taper=Math.min(1,Math.max(0,(x+.4)*2))*Math.min(1,z*3);
            return -.018*taper*(Math.exp(-96*(crest-.18)**2)+Math.exp(-96*(crest+.25)**2));
          }});
      }
      p(-.249,.188,-.024,.419,.111,.444,'#ee3b45',{power:.77,rzAngle:-.087,detail:32});
      p(-.066,.123,.401,.121,.117,.105,'#ff5b46');
      p(.078,.054,.483,.091,.214,.066,'#ff3442',{power:.82,rzAngle:.982,taper:-.184});
      p(-.081,-.018,.478,.081,.163,.058,'#ea1833',{rzAngle:-.145,taper:.25});
      // The bill points diagonally towards the viewer. Its inner end stays
      // inside the head as the lower jaw swings about the honk hinge.
      p(-.653,.606,.402,.338,.083,.21,'#f57519',{power:.82,ryAngle:.685,jaw:true,detail:24});
      p(-.669,.683,.426,.371,.103,.22,'#ffa311',{power:.84,ryAngle:.685,rzAngle:.056,detail:26});
      for(const k of [-1,1]) {
        p(-.842+k*.081,.746+k*.0045,.567+k*.099,.031,.013,.017,'#994416',{rxAngle:k*.29,ryAngle:.685,rzAngle:.18});
      }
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
      p(0,.127,0,.862,.838,.389,this.shell,{power:.91,detail:52});
      for(const k of [-1,1]){
        p(.47*k,-.614,-.01,.085,.22,.115,'#502c34',{power:.6,rzAngle:k*.55});
        p(.54*k,.772,-.04,.055,.278,.056,'#53323d',{power:.71,rzAngle:-k*.56});
        p(.606*k,.931,.054,.375,.211,.222,this.shell,{power:.804,rzAngle:-k*.572,taper:.29,detail:25});
        p(.735*k,1.139,.03,.065,.067,.072,'#ffc433');
      }
      p(0,1.004,-.072,.036,.195,.043,'#563030');
      p(0,1.192,-.061,.132,.074,.069,'#ffc226',{power:.51});
      p(0,.127,.253,.754,.745,.163,'#ffba27',{core:true,detail:47});
      p(0,.127,.349,.691,.681,.124,'#fff7da',{body:true,detail:46});
      // Enamel back plate, winding key and sound vents.
      p(0,.127,-.286,.586,.567,.148,'#ba2731',{detail:32});
      p(0,.127,-.305,.552,.537,.147,'#ff6450',{detail:32});
      p(0,.163,-.443,.136,.136,.058,'#873035',{detail:16});
      p(0,.163,-.523,.078,.078,.107,'#ffae27',{power:.7,detail:14});
      p(0,.163,-.61,.098,.052,.044,'#ffc731',{power:.6});
      for(const k of [-1,1]) {
        p(k*.14,.163,-.607,.036,.036,.042,'#ffce43',{ring:.093,detail:16});
        p(k*.415,.127,-.39,.042,.042,.03,'#ffc433');
        p(k*.099,-.137,-.418,.024,.072,.025,'#a32f37',{power:.65,rxAngle:.17});
      }
      p(0,-.12,-.426,.024,.09,.025,'#a32f37',{power:.65,rxAngle:.15,detail:12});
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
    name:'汽水罐',shell:'#ff8518',core:'#ffffb1',chip:'#f7580d',tint:'#fff1c8',sound:'soda',cue:'fizz',lift:.012,wrapPrint:true,
    build(p){
      // A circular cross section with flat ends, rolled rims and a pull tab.
      const wall={power:.31,radialPower:1};
      p(0,.182,0,.636,.874,.636,this.shell,{...wall,body:true,detail:62});
      for(const k of [-1,1]) {
        p(0,.182+k*.855,0,.567,.068,.567,'#a5bcd4',{...wall,detail:32});
        p(0,.182+k*.9,0,.046,.046,.045,'#c8dbec',{ring:.533,rxAngle:PI/2,detail:26});
      }
      p(0,-.731,0,.395,.022,.395,'#91aac4',{...wall,detail:22});
      p(0,1.09,.25,.153,.021,.132,'#627f9b',{power:.65,detail:18});
      p(0,1.12,-.156,.044,.044,.034,'#e7f4ff',{ring:.135,rxAngle:PI/2,detail:16});
      p(0,1.118,.059,.102,.037,.103,'#e7f4ff',{power:.5,detail:14});
      p(0,1.151,.048,.047,.023,.047,'#a2bad0');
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
      p(0,.222,0,.716,.99,.021,'#7753bd',{power:.28,detail:32});
      p(-.697,.632,.095,.032,.155,.041,'#543975',{power:.56,detail:14});
      p(0,.548,.276,.588,.49,.105,'#393960',{power:.255,detail:37});
      p(0,.548,.341,.501,.383,.076,'#96edcb',{power:.216,body:true,detail:48});
      p(-.361,-.276,.302,.214,.076,.065,'#392853',{power:.43});
      p(-.361,-.276,.305,.076,.218,.065,'#392853',{power:.43});
      for(const k of [-1,1]){
        p(.357+k*.131,-.272+.064*k,.313,.113,.114,.07,k===1?'#ff4f82':'#ffbd31');
        p(.092*k,-.572,.273,.064,.027,.041,'#473155',{rzAngle:.2,power:.62});
        for(const y of [-.493,.925])p(.539*k,y,-.265,.042,.042,.022,'#644295');
      }
      // A cartridge with a tiny heart label and a latched battery cover.
      p(0,.716,-.263,.443,.369,.049,'#573880',{power:.32,detail:22});
      p(0,.763,-.292,.387,.348,.063,'#cdbdff',{power:.29,detail:22});
      p(0,.743,-.348,.293,.212,.024,'#fff1d9',{power:.32,detail:16});
      for(const k of [-1,1])p(k*.055,.749,-.37,.071,.142,.02,'#ff5284',{rzAngle:-k*.719,detail:14});
      p(0,-.214,-.262,.413,.351,.048,'#714ab8',{power:.32,detail:22});
      p(0,-.214,-.279,.389,.327,.05,'#b090ff',{power:.32,detail:22});
      p(0,.07,-.329,.122,.057,.031,'#664398',{power:.52});
      for(const y of [-.148,-.224,-.3])p(0,y,-.329,.174,.015,.013,'#d3b7ff',{power:.55});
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
      p(-.036,.352,.728,.088,.094,.039,'#f4ffff',{rxAngle:-.2,ryAngle:-.15,detail:16});
      p(.128,.087,.753,.075,.041,.019,'#7acff4',{rzAngle:.212});
      p(.25,.215,.741,.033,.034,.022,'#f4ffff');
      // Through-viewfinder, film door, counter and film ejection slot.
      p(-.64,.644,-.327,.215,.152,.069,'#3b3756',{power:.43});
      p(-.64,.644,-.384,.156,.091,.063,'#96e0ff',{power:.41});
      p(-.596,.675,-.445,.052,.014,.009,'#f6ffff');
      p(.686,.627,-.354,.102,.105,.041,'#ffb635',{detail:14});
      p(.686,.627,-.392,.061,.063,.018,'#3b3756');
      p(.662,.646,-.41,.014,.015,.008,'#fff8de');
      p(0,.039,-.344,.792,.338,.056,'#2677a6',{power:.34,detail:26});
      p(0,.039,-.361,.757,.308,.057,'#69c7e4',{power:.34,detail:26});
      p(0,.134,-.411,.465,.083,.025,'#2889b6',{power:.46});
      p(0,.134,-.43,.414,.035,.022,'#3b3756',{power:.46});
      p(.758,.029,-.402,.061,.113,.043,'#ffbd37',{power:.49,detail:14});
      for(const k of [-1,1])p(-.758,.037+k*.15,-.389,.044,.068,.044,'#2383ae',{power:.52});
    }
  };
  return [goose,clock,game,camera,soda];
})();
