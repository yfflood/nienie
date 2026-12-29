'use strict';
// Individual round pieces sit in a clear, gathered sweet bag. The calyces
// and flowers are printed on the spherical surfaces, beneath the film.
window.Bundles=(()=>{
  const tau=Math.PI*2;
  const rows=[
    [-.516,[-.576,-.196,.212,.576]],
    [-.19,[-.74,-.371,.015,.387,.743]],
    [.112,[-.585,-.2,.185,.565]],
    [.397,[-.391,.004,.392]],
    [.666,[-.196,.199]]
  ];
  const pieces=[];
  for(const [y,xs] of rows)for(const x of xs){
    const k=pieces.length;
    pieces.push({x:x+.012*Math.sin(k*8),y:y+.016*Math.sin(k*5.2),
      r:.201+.01*Math.cos(1.8*k)-(k>=16?.015:0),
      z:.19+.054*Math.cos(k*3)-.205*x*x-.20*y*y});
  }
  const palettes=[
    ['#3459b9','#4851bd','#3354b3','#5376eb','#4146ac','#5781e8'],
    ['#fff3cb','#fffaf1','#ffe8ad','#fff8e4','#ffecb7','#fff9e5'],
    ['#ff637e','#ffac30','#ffdf42','#5fe4a8','#40c9ff','#b588fc','#ff89d1']
  ];
  // Each rainbow sweet keeps its own hue when the shell comes off.
  const candyCores=['#ff9ca8','#ffbf78','#ffe972','#8ff4bd','#82e2ff','#cfabff','#ffa5e2'];
  const candyChips=['#cf2c58','#d6721b','#d29e0f','#1da970','#1994ce','#8d51d6','#da4aa2'];
  function pouch(index,name,shell,core,chip,tint,tie){
    const berry=index===0,rice=index===1;
    const colors=palettes[index];
    const pearls=pieces.map((position,k)=>{
      const t=index===2?(k*3+Math.floor(k/5))%colors.length:(k*5+Math.floor(k/4))%colors.length;
      return {...position,color:colors[t],
        core:berry?'#9486f6':rice?'#ffe8a6':candyCores[t],
        chip:berry?'#393b96':rice?'#dc992d':candyChips[t]};
    });
    return {
      name,shell,core,chip,tint,sound:berry?'fruit':'candy',
      sealed:berry||rice,
      liquid:berry?['蓝莓','#8049db','#361085','#ecd4ff']:rice?['桂花蜜','#ffa522','#bf5509','#fff492']:null,
      pearls,rainbow:index===2,coat:berry?[.69,.95,.54]:rice?[.51,1,.89]:[1,.59,.94],
      build(p){
        // A slightly inset row behind the visible balls closes the interstices.
        p(0,.004,-.217,.83,.688,.21,chip,{power:.74,taper:.20,detail:24});
        for(const {x,y,z,r,color} of pearls){
          p(x,y,z,r,r*.986,r,color,{body:true,detail:20,core:true});
        }
        // Fluted cellophane gathers into the ribbon. The front is rendered
        // last in a separate translucent pass so all the balls stay distinct.
        for(let j=-2;j<=2;j++){
          p(j*.123,1.082,-.04+.015*Math.cos(j*3),.117,.197-.014*Math.abs(j),.115,
            j%2?tint:'#fff9eb',{rzAngle:-j*.33,taper:-.39,power:.62,detail:15});
        }
        p(0,.799,.015,.282,.173,.2,tint,{detail:16});
        const ribbon=berry?'#305390':rice?'#da6718':'#a72b67';
        for(const k of [-1,1]){
          p(k*.109,.876,.368,.078,.154,.054,ribbon,{power:.48,rzAngle:k*.6,detail:13});
          p(k*.106,.883,.396,.072,.147,.051,tie,{power:.46,rzAngle:k*.6,detail:13});
          p(k*.214,.964,.337,.205,.136,.091,tie,
            {power:.68,taper:k*.09,rzAngle:k*.25,detail:22});
          p(k*.224,.953,.4,.139,.065,.041,ribbon,{rzAngle:k*.25,detail:14});
          p(k*.232,.997,.415,.148,.043,.033,tie,{rzAngle:k*.22,detail:14});
        }
        p(0,.937,.476,.121,.112,.084,tie,{power:.66,detail:22});
        p(-.036,.973,.547,.033,.012,.012,'#fff9c4',{rzAngle:.4,detail:8});
        p(0,.055,0,.953,.826,.587,tint,{film:true,taper:.24,power:.68,detail:56});
      },
      paint(ctx,oval){
        // Inward dimples and five little sepals distinguish each blueberry.
        for(const [i,{x,y,r}] of pearls.entries()){
          const a=i*2.41+.76;
          const u=x+Math.cos(a)*r*.41,v=-y-Math.sin(a)*r*.39;
          if(berry){
            ctx.save();ctx.translate(u,v);ctx.rotate(a);
            oval(0,0,.06,.054,'#16276560');
            for(let j=0;j<5;j++){
              ctx.rotate(tau/5);
              oval(0,-.033,.017,.03,'#263171');
            }
            oval(0,0,.042,.036,'#151e54');
            oval(-.006,.01,.025,.014,'#4857a3');
            ctx.restore();
            for(let k=0;k<3;k++)oval(x-.06+k*.029,-y+.102+Math.cos(k*4+i)*.019,
              .007,.005,'#cbe6ff8c');
          }else if(rice){
            for(let k=0;k<3;k++){
              const phase=a+k*2.17;
              const s=k===0?.033:.016;
              ctx.save();
              ctx.translate(x+Math.cos(phase)*.10,-y+Math.sin(phase)*.089);
              ctx.rotate(phase);
              for(let j=0;j<4;j++){
                ctx.rotate(tau/4);
                oval(0,-s*.72,s*.52,s*.78,j%2?'#ffae17':'#ffcc29',.16);
              }
              oval(0,0,.009,.009,'#de7114');ctx.restore();
            }
          }else{
            for(let j=0;j<3;j++)oval(u+.022*j,v+.015*j,.008,.017,'#fff9e8b9',.48);
          }
          oval(x-r*.42,-y-r*.51,.032,.013,'#ffffffc4',-.64);
          oval(x-r*.24,-y-r*.63,.011,.011,'white');
        }
      }
    };
  }
  return [
    pouch(0,'蓝莓袋','#3e5bd7','#b4daff','#4648ad','#addeff','#77deff'),
    pouch(1,'桂花圆子','#fff2c8','#fffae2','#ffbf40','#fff1b8','#ffac24'),
    pouch(2,'彩虹糖球','#ff758e','#fff5db','#e96191','#ffdbee','#ff5187')
  ];
})();
