'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const flavors=Mochi.flavors, sfx=CrispAudio;
  const controls=$('#choices'), meter=$('#meter'), percent=$('#percent'), fill=$('#fill');
  const fx=$('#fx'), pen=fx.getContext('2d'), shadow=$('.shadow'), instruction=$('#instruction');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const randPick=a=>a[Math.floor(Math.random()*a.length)];
  const groups=$('#groups'), shelf=$('#shelf');
  // Display order is independent of the IDs used by models and saved artwork.
  const categories=[['果蔬摊',5],['小吃铺',10],['杂货店',15],['球球屋',30],
    ['老街摊',35],['甜品店',20],['海洋馆',25],['新品铺',41],['萌宠屋',0]];
  const groupOf=i=>categories.findIndex(([,first])=>
    flavors[i].detachable==='keys'?first===15:i>=first&&i<first+(first===41?6:5));
  const berry=['草莓','#ff3562','#ae1647','#ffadc0'];
  const liquids={
    '大白鹅':['蜂蜜','#ffa514','#ce520e','#fff275'],
    '汽水罐':['橙汁','#ff7916','#d43f09','#ffe858'],
    '草莓兔':berry, '草莓':berry,
    '布丁猫':['焦糖','#db651d','#903119','#ffc065'],
    '葡萄熊':['葡萄','#a456fa','#651a9f','#f5adff'],
    '西瓜':['西瓜','#ff4845','#c72238','#ffafa0'],
    '甜甜圈':['覆盆子','#fb367d','#b31553','#ffc0df'],
    '冰淇淋':['蓝莓','#786eff','#4536ae','#b4dcff'],
    '荷包蛋':['蛋黄','#ffac03','#ea5700','#fff974']
  };
  const filling=item=>item.liquid||liquids[item.name];
  const tabs=categories.map(([name],k)=>{
    const b=document.createElement('button');
    b.textContent=name;b.setAttribute('aria-controls','choices');
    b.onclick=()=>changeGroup(k);groups.appendChild(b);return b;
  });
  const picks=categories.map(([,first])=>first);
  let group=0, swipe=null, suppress=0;
  function changeGroup(k) {
    if(group===k)return;
    choose(picks[k],true);
  }
  shelf.addEventListener('pointerdown',e=>{
    if(e.isPrimary&&e.button===0){
      suppress=0;
      swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
      e.target.setPointerCapture(e.pointerId);
    }
  });
  shelf.addEventListener('pointercancel',()=>{swipe=null;});
  shelf.addEventListener('pointerup',e=>{
    if(swipe?.id!==e.pointerId)return;
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
    swipe=null;
    if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.2){
      suppress=performance.now()+320;
      changeGroup((group+tabs.length-Math.sign(dx))%tabs.length);
    }else if(e.pointerType==='touch'&&Math.hypot(dx,dy)<16){
      // Some browsers omit the compatibility click after a shelf swipe.
      // Handle this tap here and absorb the delayed click if it arrives.
      suppress=performance.now()+320;
      e.target.closest('button')?.click();
    }
  });
  shelf.addEventListener('click',e=>{
    if(e.detail&&performance.now()<suppress){e.stopPropagation();e.preventDefault();}
  },true);
  const tiles=flavors.map((f,i)=>{
    const button=document.createElement('button');
    button.className='flavor';button.style.setProperty('--tint',f.tint);
    if(f.name.length>=4)button.classList.add('long');
    button.setAttribute('aria-label',f.name);
    button.innerHTML='<img src="mochi-'+i+'.webp?v=15" draggable="false" alt=""><span>'+f.name+'</span>';
    if(filling(f)){
      const [name,color,dark]=filling(f);
      button.title=f.name+' · '+name+'流心';
      button.setAttribute('aria-description',name+'流心');
      const drop='M13 3C11 8 4 12 4 19a9 9 0 0 0 18 0C22 12 15 8 13 3Z';
      button.insertAdjacentHTML('beforeend','<svg class="drop" aria-hidden="true" viewBox="0 0 26 30">'+
        '<path d="'+drop+'" stroke="#fffbee" stroke-width="5" stroke-linejoin="round"/>'+
        '<path d="'+drop+'" fill="'+color+'" stroke="'+dark+'" stroke-width="2"/>'+
        '<path d="M11 13Q7 17 9 20" stroke="white" stroke-width="3" stroke-linecap="round" fill="none"/></svg>');
    }
    button.onclick=()=>choose(i,true);
    controls.appendChild(button);
    return button;
  });
  const orbs=[[21,24,3.1],[15,52,5.4],[11,60,1.4],[84,23,4.6],[92,16,1.7],[76,62,3.6],[80,59,1.2],[27,76,1.6]];
  const lights=[[4,47,2.7],[17,17,1.8],[23,42,2.8],[29,16,1.4],[21,73,2.3],[32,61,1.2],[89,65,3.1],[93,61,1.4],[68,21,1.7],[81,44,2.6],[72,74,2.2],[61,11,1.1],[8,71,1.4],[95,34,1.7]];
  $('#sky-motes').innerHTML=[...orbs,...lights].map(([x,y,w],i)=>
    '<svg style="left:'+x+'%;top:'+y+'%;width:min('+w+'vw,'+w*1.6+'vh);animation-delay:-'+rnd(0,6)+'s"><use href="#'+(i<orbs.length?'bubble':'twinkle')+'"/></svg>'
  ).join('');

  let enabled=true;
  try {enabled=localStorage.getItem('crisp.audio')!=='off';}catch{}
  function sound(on) {
    enabled=on;
    const btn=$('#audio');
    btn.setAttribute('aria-pressed',on);
    btn.title=on?'关闭声音':'打开声音';btn.setAttribute('aria-label',btn.title);
    sfx.setEnabled(on);
  }
  sound(enabled);
  $('#audio').onclick=()=>{
    sound(!enabled);
    if(enabled){sfx.unlock();sfx.squish(.4);}
    try{localStorage.setItem('crisp.audio',enabled?'on':'off');}catch{}
  };
  $('#new').onclick=()=>choose(id,true);

  const mix=window.Mix={}, recipe=$('#recipe'),mixButton=$('#mix');
  const options=Array.from(recipe.querySelectorAll('[data-mix]'));
  let saved;
  try{saved=JSON.parse(localStorage.getItem('crisp.mix'));}catch{}
  for(const button of options){
    const key=button.dataset.mix;
    mix[key]=saved?.[key]===true;
    button.onclick=()=>{
      mix[key]=!mix[key];
      applyMix(key);
      sfx.unlock();
      if(mix[key]&&['beads','glitter','salt','stickWax'].includes(key)){
        sfx.rub(.95,0,key==='stickWax');
      }else sfx.squish(.34);
    };
  }
  function renderMix(){
    for(const btn of options)btn.setAttribute(btn.hasAttribute('aria-checked')?'aria-checked':'aria-pressed',mix[btn.dataset.mix]);
    mixButton.classList.toggle('custom',Object.values(mix).some(Boolean));
  }
  renderMix();
  function applyMix(key){
    renderMix();
    try{localStorage.setItem('crisp.mix',JSON.stringify(mix));}catch{}
    if(tray){
      if(!key||['beads','glitter','salt'].includes(key)){
        for(const b of tray.balls)if(!b.merged)(b.gel??b.filling)?.draw();
      }
      tray.dirty=true;
    }
    dirty=true;
    request();
  }
  $('#clear-recipe').onclick=()=>{
    for(const key of Object.keys(mix))mix[key]=false;
    applyMix();
  };
  mixButton.onclick=()=>{
    cancelAll();sfx.unlock();
    recipe.showModal();
  };
  recipe.addEventListener('click',e=>{if(e.target===recipe)recipe.close();});
  let lastRub=0;
  function rub(p,x,y,now){
    if(!p.soft||!enabled||!(chips.stuck||mix.beads||mix.salt||mix.glitter))return;
    const distance=Math.hypot(x-p.x,y-p.y);
    p.rub=(p.rub||0)+distance;
    if(now-lastRub<95||p.rub<.034)return;
    sfx.rub(clamp(.32+2.3*p.rub,.35,1),x,chips.stuck>0);
    p.rub=0;lastRub=now;
  }

  // Shared projection of the shell and filling about the canvas centre.
  // Translation is in fractions of canvas width, so the two resolutions can differ.
  function projection(q,pin,scale) {
    const c=Math.cos(angle),s=Math.sin(angle),t=.87*pin;
    const sx=(1+.22*q)*scale/zoom,sy=(1-.24*q)*scale/zoom;
    const cross=1.36*t*c*s, cy=.24-lift;
    const d=sy*(1+t*(.36*c*c-s*s));
    return [sx*(1+t*(.36*s*s-c*c)),sy*cross,sx*cross,d,
      -sx*cross*cy*zoom/2.68, (cy*(scale-d*zoom)+scale*q*.24*.74)/2.68];
  }

  // Use exactly the same openings on browsers without WebGL.
  function flatRenderer(canvas) {
    const ctx=canvas.getContext('2d');
    const paint=document.createElement('canvas').getContext('2d');
    paint.canvas.width=paint.canvas.height=520;
    let image,lastView;
    return {
      choose(i) {
        lastView=null;
        image=tiles[i].firstChild;
        if(!image.complete)image.addEventListener('load',()=>{dirty=true;request();},{once:true});
        return SugarToy.buildMesh(i).inside;
      },
      draw({transform=identity,projection,expression}){
        if(projection){projection.fallback(ctx,id,expression);return;}
        const [a,b,c,d,tx,ty]=transform;
        const n=canvas.width;
        ctx.clearRect(0,0,n,n);
        if(lastView!==view){
          if(turned()||!image.naturalWidth)projector.fallback(paint,id);
          lastView=view;
        }
        ctx.save();
        ctx.setTransform(a,b,c,d,n*(.5+tx),n*(.5+ty));
        ctx.translate(0,-lift*zoom*n/2.68);
        ctx.scale(zoom,zoom);
        ctx.drawImage(turned()||!image.naturalWidth?paint.canvas:image,-n/2,-n/2,n,n);
        if(version&&shell.remaining) {
          ctx.scale(n/2.68,n/2.68);ctx.translate(-1.25,-1.36);ctx.scale(2.5/768,2.5/768);
          ctx.globalCompositeOperation='source-atop';
          for(let i=0;i<2;i++){
            ctx.fillStyle=i?'#ffae87dc':flavors[id].chip+'88';
            ctx.fill(shell.peels[i]);
            ctx.strokeStyle='#88463796';ctx.lineWidth=6;ctx.stroke(shell.rims[i]);
            ctx.strokeStyle='#fff9d9';ctx.lineWidth=2.4;ctx.stroke(shell.rims[i]);
          }
          ctx.lineCap=ctx.lineJoin='round';
          shell.bands?.forEach((path,i)=>{
            const w=.73+i*.49;
            ctx.strokeStyle='#4d252cb0';ctx.lineWidth=w;ctx.stroke(path);
            ctx.save();ctx.translate(-.37*w-.28,-.5*w-.19);
            ctx.strokeStyle='#fffbe2aa';ctx.lineWidth=Math.max(.68,.46*w);ctx.stroke(path);
            ctx.restore();
          });
          if(layerCounts[2]){
            ctx.strokeStyle='#fff7dd';ctx.lineWidth=4;ctx.stroke(shell.rims[2]);
            ctx.globalCompositeOperation='destination-out';
            ctx.fillStyle='#fff';ctx.fill(shell.holes);
          }
        }
        ctx.restore();
      }
    };
  }
  let toy=$('#toy'), renderer;
  try {renderer=SugarToy.create(toy);}catch(error){console.warn(error);}
  if(!renderer) {
    const replacement=toy.cloneNode();toy.replaceWith(replacement);toy=replacement;
    renderer=flatRenderer(toy);
  }
  let id=0, shell, hit, particles=[], frame=0, last=0, ratio, bounds;
  const slimeCanvas=$('#slime'), wrapper=$('.frame'), stage=$('#stage');
  const board=$('#board');
  let clay=null,syrup=null,liquid=null,baseY,sideLimit,tray=null;
  let reach,overscan;
  let body=null,chips,boardDepth=.19;
  function impact(strength,x){
    sfx.slap(strength,x);
    if(enabled&&strength>.38&&navigator.vibrate)navigator.vibrate(Math.round(5+strength*18));
  }
  let joinHint=0;
  function joinLayers(x){
    if(enabled&&navigator.vibrate)navigator.vibrate(8);
    sfx.squish(.71,x,true);
    clearTimeout(joinHint);
    joinHint=setTimeout(()=>{joinHint=0;showHint();},1400);
    showHint();
  }
  function castShadow(){
    const airborne=body?.clearance??0;
    const span=body?.shadowWidth??.78;
    const x=body?.shadowX??0;
    const depth=body?Math.round(body.depth*500)/500:.19;
    const floor=baseY+depth-.19;
    if(depth!==boardDepth){
      PastryBoard.paint(board,toy.width,zoom,lift,floor,sideLimit,depth);
      boardDepth=depth;
    }
    shadow.style.top=(50+100*(.24-lift-floor)*zoom/2.68)+'%';
    shadow.style.opacity=String((tray?.55:body?.26:1)/(1+airborne*2.55));
    const width=(span+.12*airborne)*zoom/.78;
    shadow.style.transform='translateX('+(x*unit)+'px) scale('+width+','+(.82+.6*airborne+5.1*(depth-.19)+1.5*(body?.spread??0))+')';
  }
  const identity=[1,0,0,1,0,0];
  let gelPose=identity;
  let dirty=true, blinkTimer, blinkUntil=0, expression, finishAt=0, popAt=0;
  let pose, version=0, unit=1, originX, originY, zoom=1, lift=0;
  const pointers=new Map();
  const orbit=$('#orbit');
  const arrange=$('#arrange');
  function spreadPieces(enable){
    if(!tray?.mount||Boolean(tray.mount.overhead)===enable)return;
    cancelAll();
    tray.spread(enable);
    wrapper.classList.toggle('overhead',enable);
    orbit.hidden=enable;
    measure();
    sfx.unlock();sfx.swap();showHint();dirty=true;request();
  }
  arrange.onclick=()=>spreadPieces(!tray.mount.overhead);
  let projector,view,azimuth=0,elevation=0,turnDue=false,gesture=null;
  function turned(){return Math.abs(azimuth)+Math.abs(elevation)>.001;}
  function orientation(){
    const c=Math.cos(azimuth),s=Math.sin(azimuth),a=Math.cos(elevation),b=Math.sin(elevation);
    // Column-major local-to-view rotation, shared by drawing and ray picking.
    return new Float32Array([c,b*s,-a*s, 0,a,b, s,-b*c,a*c]);
  }
  function labelView(){
    const back=turned();
    orbit.classList.toggle('turned',back);
    const label=back?'回正':'转动';
    if(orbit.lastElementChild.textContent!==label){
      orbit.lastElementChild.textContent=label;
      orbit.title=back?'轻点回正，拖动继续旋转':'拖动旋转，轻点查看侧面';
    }
  }
  function rotateTo(x,y){
    azimuth=Math.atan2(Math.sin(x),Math.cos(x));
    elevation=clamp(y,-1.55,1.55);
    turnDue=true;request();
  }
  // Coalesce touch events. Each visible frame needs at most one depth pass.
  function applyView(){
    if(!turnDue)return;
    turnDue=false;
    view=orientation();
    if(tray)tray.setView(view);
    else{
      if(shell.remaining){
        projector.setView(view);
        const before=shell.hasOpening;
        shell.reproject(view);
        if(shell.hasOpening!==before)showHint();
        if(version)version++;
      }
      if(clay){
        clay.turn(view);
        body?.reorient();
        if(syrup?.active)for(const s of syrup.streams){
          if(!s.anchor)continue;
          const p=projector.project(s.anchor);
          syrup.bind(s,clay,p.x,p.y);
        }
      }
    }
    labelView();
    dirty=true;
  }
  const spring=(k=265,c=21)=>({value:0,v:0,k,c});
  let squash, pinch, yaw, pitch, angle=0, pivot=0, hands, lastHonk=-Infinity, callLength=0;
  const hand=()=>({force:spring(475,29),dent:[0,0,0,9],grip:[0,0,0,0],x:spring(),y:spring()});
  function tick(s,target,dt){
    const steps=Math.ceil(dt/.008);
    const h=dt/steps;
    for(let i=0;i<steps;i++) {
      s.v+=((target-s.value)*s.k-s.v*s.c)*h;
      s.value+=s.v*h;
    }
    if(Math.abs(s.v)<.003&&Math.abs(s.value-target)<.0004){s.value=target;s.v=0;}
    return s.value;
  }
  function request(){if(!frame&&!document.hidden)frame=requestAnimationFrame(update);}
  function blink() {
    clearTimeout(blinkTimer);
    if(!shell.remaining||reduced||(flavors[id].build&&!flavors[id].animated))return;
    blinkTimer=setTimeout(()=>{
      blinkUntil=performance.now()+135;request();blink();
    },rnd(3200,6300));
  }
  function layTable(){
    board.style.cssText='';
    if(tray?.mount?.overhead){
      PastryBoard.overhead(board,toy.width);
      return;
    }
    if(tray?.mount){
      const menu=groups.getBoundingClientRect();
      const space=menu.right<originX?(originX-menu.right-5)/unit:reach.side;
      const desk=PearlTray.worktop(space);
      // Leave space for the front bevel above the controls. The underside
      // of the parent no longer determines how far a key can slide.
      baseY=Math.max(-1.04,(originY-stage.getBoundingClientRect().bottom)/unit+desk.halfDepth+.145);
      sideLimit=desk.halfWidth;
      const width=2*(desk.front+.045)*unit,height=2*(desk.halfDepth+.15)*unit;
      board.style.width=width+'px';board.style.height=height+'px';
      board.style.left=(bounds.width-width)*.5+'px';
      board.style.top=(originY-bounds.top-baseY*unit-height*.5)+'px';
      board.width=Math.round(width*ratio);board.height=Math.round(height*ratio);
      PastryBoard.desk(board,unit*ratio,sideLimit,desk.halfDepth);
      tray.setTable(baseY,sideLimit,impact,reach,desk);
      return;
    }
    // Enlarge the round board toward the back, keeping its front lip
    // clear of the tool row and the original contact area on the wood.
    const sx=Math.min(1.32,(innerWidth*.5-3)/(sideLimit*unit));
    board.style.transformOrigin='50% '+(originY-bounds.top+(.19-baseY)*unit)+'px';
    board.style.transform='scale('+sx+',1.26)';
    PastryBoard.paint(board,toy.width,zoom,lift,baseY,sideLimit);
    tray?.setTable(baseY,sideLimit,impact,reach);
  }
  function measure() {
    bounds=toy.getBoundingClientRect();
    ratio=Math.min(2,devicePixelRatio||1);
    toy.width=toy.height=Math.min(1024,Math.round(bounds.width*ratio));
    fx.width=innerWidth*ratio;fx.height=innerHeight*ratio;
    pen.setTransform(ratio,0,0,ratio,0,0);
    unit=bounds.width/2.68*zoom;
    originX=bounds.left+bounds.width*.5;originY=bounds.top+bounds.height*.5+(.24-lift)*unit;
    baseY=Math.max(-.84,(originY-stage.getBoundingClientRect().bottom)/unit+.293,.24-lift-1.34/zoom+.31);
    sideLimit=Math.min(innerWidth/2,bounds.width/2)/unit-.045;
    // Keep the board, model and pointer coordinates fixed. The moving layer
    // has its own bounds so that a lifted object can leave the model square.
    const side=(innerWidth*.5-4)/unit,top=(originY-4)/unit;
    reach=tray?{side,top}:{side:Math.min(1.83,side),top:Math.min(2.06,top)};
    const half=bounds.width/(2*unit),cy=.24-lift;
    overscan=Math.max(1.12,(Math.max(reach.side,reach.top-cy,1.15+cy)+.26)/half);
    const mid=bounds.top+bounds.height*.5;
    const width=tray?innerWidth+4:bounds.width*overscan;
    const height=tray?2*Math.max(mid,innerHeight-mid)+4:width;
    slimeCanvas.style.width=width+'px';
    slimeCanvas.style.height=height+'px';
    slimeCanvas.style.left=(bounds.width-width)*.5+'px';
    slimeCanvas.style.top=(bounds.height-height)*.5+'px';
    boardDepth=.19;
    layTable();
    tray?.resize(toy.width,width/bounds.width,height/bounds.height);
    resizeClay();
    body?.resize(baseY,sideLimit);
    castShadow();
    dirty=true;request();
  }
  function resizeClay(){
    if(!clay)return;
    clay.resize(reach.side,reach.top-clay.cy,bounds.width,ratio,
      shell.remaining?shell.holes:null,overscan);
  }
  function revealFilling(){
    clay=new Dough(slimeCanvas,hit,flavors[id],liquid?.slice(1),lift,zoom,reduced);
    clay.bindVolume(projector,view);
    resizeClay();
    slimeCanvas.hidden=!shell.hasOpening;
  }
  function freeFilling(){
    clearTimeout(blinkTimer);
    slimeCanvas.hidden=false;
    wrapper.classList.add('kneading');
    slimeCanvas.style.transform='';
    gelPose=identity;
    toy.setAttribute('aria-label','揉一揉'+flavors[id].name+'的史莱姆');
    body=new GelBody(clay,baseY,sideLimit,impact,reduced);
    body.onJoin=joinLayers;
    // A stationary finger that broke the last chip hasn't pulled the gel.
    // Keep any existing grips, and only start a new one on actual movement.
    for(const p of pointers.values()){
      if(p.soft)body.grab(p,performance.now(),true);
      else {p.x0=p.x;p.y0=p.y;}
    }
  }
  const tools=document.createElement('div');
  tools.className='tools';
  tools.innerHTML='<button id="roundup">揉成团</button><button id="slam">摔一下</button><button class="again">再捏一个</button>';
  const progress=$('#progress'),combineButton=$('#combine');
  progress.after(tools);
  function combine(){
    if(!tray?.canCombine())return;
    cancelAll();sfx.unlock();tray.combine();
  }
  combineButton.onclick=combine;
  function combined(b){
    sfx.squish(.98,b.x);sfx.rub(.88,b.x,chips.stuck>0);
    if(enabled&&navigator.vibrate)navigator.vibrate(18);
    clearTimeout(joinHint);
    joinHint=setTimeout(()=>{joinHint=0;showHint();},1600);
    showProgress();dirty=true;request();
  }
  $('.again').onclick=()=>choose(id,true);
  $('#slam').onclick=()=>{
    if(shell.remaining)return;
    spreadPieces(false);
    cancelAll();sfx.unlock();
    (tray??body).slam();
    dirty=true;request();
  };
  $('#roundup').onclick=()=>{
    if(shell.remaining)return;
    if(tray?.canCombine()){combine();return;}
    spreadPieces(false);
    cancelAll();
    clearTimeout(joinHint);joinHint=0;showHint();
    if(tray)tray.round();
    else {
      clay.make();clay.bindVolume(null,view);resizeClay();syrup?.rebind(clay);
      body=new GelBody(clay,baseY,sideLimit,impact,reduced);
      body.onJoin=joinLayers;
    }
    sfx.unlock();sfx.squish(.9);
    dirty=true;request();
  };
  const layerCounts=[0,0,0];
  function taken(mount,b){
    toy.dataset.removed=mount.removed.join(',');
    sfx.pluck(mount.keys,b.x);
    if(enabled&&navigator.vibrate)navigator.vibrate(mount.keys?11:7);
    showHint();
  }
  function pullHint(){
    const {removed,keys}=tray.mount,n=removed.length;
    if(tray.mount.overhead)return tray.done<n?'拖动摆放 · 长按捏碎':'拖动软馅翻折';
    if(!n)return keys?'抠下按键，拖到桌上摆放':'剥下玉米粒，拖到桌上摆放';
    if(!tray.remaining)return '逐个揉捏，提起往下甩';
    if(n===tray.total)return '已捏 '+tray.done+'/'+n;
    const count=(keys?'已抠 ':'已剥 ')+n+'/'+tray.total;
    return count+' · '+(!keys&&n>=12?'转动剥背面':'长按捏碎');
  }
  let hint='';
  function showProgress(){
    const pct=shell.remaining;
    (tray?tray.counts:layerCounts).forEach((n,k)=>fill.children[k].style.width=(100-100*n/shell.total)+'%');
    percent.textContent=pct+'%';meter.setAttribute('aria-valuenow',pct);
    meter.hidden=!pct;tools.hidden=!!pct;
    const joinable=tray?.canCombine();
    progress.hidden=!pct;
    progress.classList.toggle('joinable',!!joinable);
    combineButton.hidden=!joinable;
    $('#roundup').textContent=tray?.sealed?(joinable?'袋内合揉':'袋内揉圆'):joinable?'合成一团':'揉成团';
    $('#slam').hidden=!!tray?.sealed;
    if(tray)toy.dataset.pieces=tray.balls.map(b=>b.depth).join(',');
    showHint();
  }
  function showHint(){
    const pct=shell.remaining;
    arrange.hidden=!tray?.mount?.removed.length;
    arrange.parentElement.classList.toggle('parts',!arrange.hidden);
    if(!arrange.hidden)arrange.textContent=tray.mount.overhead?(tray.mount.keys?'回计算器':'回玉米'):'摊开捏';
    const text=tray&&joinHint?'粘在一起啦，继续揉':
      tray?.sealed?(!pct?'隔着袋子揉一揉':tray.done?'袋内揉捏 · 已开 '+tray.done+'/'+tray.total:'按住一颗，让它在袋里爆浆'):
      tray?.canCombine()?'拖到一起，揉成一团':
      tray?.mount?pullHint():tray?(!pct?'拖动翻折，提起往下甩':
      (tray.done?'拖动软馅翻折':'按住一颗捏碎')+' · 已开 '+tray.done+'/'+tray.total):
      !pct?(joinHint?'粘住啦，继续揉捏':'捏住任意处，拖动翻折'):
      layerCounts[2]?(shell.hasOpening?'拖软馅拉丝，滑空白处旋转':'按住这面，捏开新破口'):
      layerCounts[1]?(liquid?'再捏一层就爆浆':'再捏一层，露出软馅'):
      layerCounts[0]?(liquid?'再捏两层就爆浆':'再捏两层，露出软馅'):
      version?'继续按住，逐层捏碎':'滑动旋转，长按'+(liquid?'爆浆':'捏碎');
    if(hint!==text){hint=text;instruction.textContent=text;}
  }
  function choose(n,pop=false) {
    const item=flavors[n];
    sfx.select(item.sound,[1.04,.96,1.1,.92,.87][n%5],item.cue);
    $('.decals').classList.toggle('wide',!!item.build||n===2||n===4);
    if(pop){sfx.unlock();sfx.swap();}
    cancelAll();
    clearTimeout(joinHint);joinHint=0;
    azimuth=elevation=0;turnDue=false;view=orientation();labelView();projector=null;
    body=null;clay=null;slimeCanvas.hidden=true;slimeCanvas.style.transform='';wrapper.classList.remove('kneading');
    wrapper.style.setProperty('--toy-width',n===2?'104vw':n===4?'109vw':'116vw');
    liquid=filling(item);
    syrup=liquid?new Syrup(liquid.slice(1)):null;gelPose=identity;
    layerCounts.fill(0);
    particles=[];chips=new WaxChips(reduced);pen.clearRect(0,0,innerWidth,innerHeight);
    id=n;
    tray=null;delete toy.dataset.pieces;delete toy.dataset.removed;
    wrapper.classList.remove('overhead');orbit.hidden=false;
    wrapper.classList.toggle('workbench',!!item.detachable);
    if(item.pearls||item.detachable){
      const mount=item.detachable?new PickApart(id,renderer,taken):null;
      if(mount)toy.dataset.removed='';
      tray=new PearlTray(item,slimeCanvas,null,reduced,mount);
      tray.onCombine=combined;
      shell=tray;hit=null;
      wrapper.classList.toggle('kneading',!mount);slimeCanvas.hidden=false;
      shadow.style.transform='';
    }else{
      renderer.choose(id);
      projector=new ToyProjection(SugarToy.buildMesh(id));
      hit=(x,y)=>projector.hit(x,y);
      shell=new WaxVolume(projector);
    }
    $('.again').textContent=tray?.mount?(tray.mount.keys?'再来一台':'再来一根'):
      tray?(tray.total===4?'再捏一串':'再捏一袋'):'再捏一个';
    lastHonk=-Infinity;
    version=0;expression='smile';dirty=true;
    squash=spring(340,20);pinch=spring();hands=[hand(),hand()];
    yaw=spring(194,17);pitch=spring(217,18);
    if(pop&&!reduced){yaw.value=-.24;pitch.value=.085;}
    finishAt=0;popAt=pop?performance.now():0;
    zoom=item.zoom??[1,1.045,.989,1.04,.985][id]??1;
    lift=item.lift??[0,.053,.045,.047,.069][id]??0;
    group=groupOf(id);
    controls.classList.toggle('six',[15,41].includes(categories[group][1]));
    picks[group]=id;
    tiles.forEach((b,i)=>{
      b.hidden=groupOf(i)!==group;
      b.setAttribute('aria-pressed',i===id);
    });
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===group));
    toy.setAttribute('aria-label',tray?.mount?(tray.mount.keys?'抠下并捏碎计算器按键':'逐粒剥玉米，长按捏碎'):
      (tray?'逐颗捏开':'捏一捏')+flavors[id].name);
    showProgress();measure();blink();
  }

  function celebrate(x,y,amount) {
    if(reduced)amount=Math.min(amount,3);
    const palette=['#ff6c8d','#ffb921','#42d4b1','#be8cff','#fff6ba'];
    for(let i=0;i<amount;i++) {
      const a=rnd(0,Math.PI*2), speed=rnd(.58,3.15);
      const piece={
        x,y,vx:Math.cos(a)*speed+x*.48,vy:Math.sin(a)*speed+rnd(.42,2.2),
        spin:rnd(-10,10),r:rnd(-3,3),s:rnd(.021,.058),t:0,
        life:rnd(.38,1.34),color:randPick(palette),style:i%4===3?2:1
      };
      particles.push(piece);
    }
    if(particles.length>170)particles.splice(0,particles.length-170);
  }
  function animateBits(dt) {
    pen.clearRect(0,0,innerWidth,innerHeight);
    if(chips.visible){
      pen.save();pen.translate(originX,originY);pen.scale(unit,-unit);
      chips.draw(pen,dt,body?.viewFloor??baseY,sideLimit,!!body,clay,tray,shell);
      pen.restore();
    }
    if(syrup?.visible){
      pen.save();pen.translate(originX,originY);pen.scale(unit,-unit);
      const pressure=Math.min(1,pointers.size*.68+(shell.remaining?Math.max(0,squash.value)*.62:0));
      syrup.draw(pen,dt,{transform:gelPose,cy:.24-lift,zoom,projector,shell,name:liquid[0],
        exposed:layerCounts[2]/shell.total,pressure,floor:baseY,limit:sideLimit,slow:reduced});
      pen.restore();
    }
    particles=particles.filter(p=>{
      p.t+=dt;if(p.t>=p.life)return false;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=dt*(p.style===1?4.9:6.6);
      const size=unit*p.s*Math.min(1,(1-p.t/p.life)*2.8);
      pen.save();
      pen.translate(originX+p.x*unit,originY-p.y*unit);
      pen.rotate(p.r+p.t*p.spin);
      pen.scale(size*(.52+.48*Math.cos(p.t*10)),size);
      pen.fillStyle=p.color;pen.lineJoin='round';
      if(p.style===2) {
        pen.fillStyle='#fff8be';pen.strokeStyle='white';pen.lineWidth=.22;
        pen.beginPath();pen.moveTo(0,-1.4);
        for(let k=0;k<4;k++){pen.quadraticCurveTo(.11,-.12,1.4,0);pen.rotate(Math.PI/2);}
        pen.fill();pen.stroke();
      } else {
        pen.fillRect(-.52,-1.05,1.04,2.1);
      }
      pen.restore();return true;
    });
  }
  function etch(p,level){
    p.level=level;
    if(shell.crackAt(p.ox,p.oy,level)){
      version++;dirty=true;
      sfx.fissure(level,p.ox);
      if(shell.remaining===100&&version===1)showProgress();
    }
  }
  function openShell(p,count,now,pair) {
    const {ox:x,oy:y}=p;
    const chunks=shell.breakAt(x,y,count);
    if(!chunks.length)return;
    version++;dirty=true;
    for(const q of chunks)layerCounts[q.depth-1]++;
    chips.emit(chunks,x,y,flavors[id],gelPose,.24-lift,zoom);
    showProgress();
    const hole=chunks.find(q=>q.depth===3&&q.visible);
    if(!clay&&layerCounts[2])revealFilling();
    if(hole&&syrup&&!p.outlet){
      // One sustained press widens its own opening, even while neighbouring
      // wax chips are still breaking. It never spawns a shower of new drips.
      const source=shell.exposed(x,y)?{x,y}:hole;
      p.outlet=syrup.spill(source.x,source.y,rnd(.95,1.08),clay);
      p.outlet.anchor=projector.locate(source.x,source.y);
      sfx.popJuice(pair?1:.84,source.x);
    }
    if(!shell.remaining){
      freeFilling();
      sfx.finish(x);finishAt=now;
      celebrate(0,.32,14);
      if(enabled&&navigator.vibrate)navigator.vibrate([12,32,15]);
    }else{
      squash.v=Math.min(squash.v+1.45,4);
      sfx.crack(Math.min(count/8,1),shell.remaining/100,x,pair?'pinch':p.open?'hold':'tap');
      if(enabled&&navigator.vibrate)navigator.vibrate(count>5?13:6);
    }
    if(!p.open){p.open=true;p.x0=p.x;p.y0=p.y;}
    p.rounds++;
    p.next=now+(p.rounds<3?245:pair?182:148);
  }
  function local(x,y) {return {x:(x-originX)/unit,y:(originY-y)/unit};}
  function grip(p,now) {
    p.soft=true;
    if(body)body.grab(p,now);
    else clay.grab(p);
    if(shell.remaining&&syrup&&!p.outlet){
      p.outlet=syrup.spill(p.ox,p.oy,.86,clay);
      p.outlet.anchor=projector.locate(p.ox,p.oy);
      sfx.popJuice(.61,p.ox);
    }
    p.finger.grip=[p.ox,p.oy,0,0];
    p.lastStretch=now;p.lastX=p.x;p.lastY=p.y;
    if(now-finishAt>350||!finishAt)sfx.squish(.64,p.ox);
  }
  function honk(x,now,short=false){
    if(flavors[id].cue!=='goose'||now-lastHonk<330)return;
    sfx.honk(x,short);
    lastHonk=now;callLength=short?180:450;
  }
  function start(key,pt,pressure=0,ball=null) {
    if(pointers.size>=2||pointers.has(key))return;
    sfx.unlock();
    const now=performance.now();
    if(tray){
      ball??=tray.mount?.first(tray.balls)??tray.order.find(b=>!b.gel)??tray.order[0];
      const p={...(key==='kbd'?{x:ball.x,y:ball.y}:pt),ball,pressure,beginForce:pressure};
      pointers.set(key,p);
      tray.start(p,now);request();return;
    }
    const index=pointers.size&&pointers.values().next().value.finger===hands[0]?1:0;
    const finger=hands[index]=hand();
    const p={...pt,ox:pt.x,oy:pt.y,x0:pt.x,y0:pt.y,finger,start:now,beginForce:pressure,
      pressure,level:0,charge:0,open:false,soft:false,rounds:0,next:0};
    pointers.set(key,p);
    if(pointers.size===2) {
      const [a,b]=pointers.values();
      pivot=Math.hypot(a.x-b.x,a.y-b.y);
      angle=Math.atan2(a.y-b.y,a.x-b.x);
    }
    finger.dent=[pt.x,pt.y,.12,10];
    finger.force.value=.12;finger.force.v=3.7;
    if(shell.exposed(pt.x,pt.y))grip(p,now);else etch(p,1);
    if(pointers.size===1)honk(pt.x,now);
    squash.v=p.soft?3.4:1.35;
    dirty=true;request();
  }
  function end(key,cancel=false) {
    const p=pointers.get(key);
    if(!p)return;
    if(tray){
      tray.end(p,cancel);pointers.delete(key);request();return;
    }
    if(p.outlet)p.outlet.released=true;
    if(p.soft&&clay){
      // A fast flick can finish between two animation frames.
      const holding=[...pointers.values()].filter(f=>f.soft);
      if(body)body.end(p,holding,cancel,performance.now());
      else{
        if(!cancel)clay.move(holding,.004);
        if(holding.length===1)clay.release();
      }
    }
    pointers.delete(key);
    const f=p.finger;
    if(p.soft){
      const extent=Math.hypot(p.x-p.x0,p.y-p.y0);
      f.x.v*=.11;f.y.v*=.11;
      if(!cancel&&(!finishAt||performance.now()-finishAt>500))
        sfx.squish(clamp(.2+extent*.59,.2,.9),p.x,true);
    }
    if(!pointers.size)squash.v=Math.min(squash.v,p.soft?-2.9:-1.05);
    dirty=true;request();
  }
  function cancelAll(){
    clearTimeout(gesture?.timer);gesture=null;
    for(const key of pointers.keys())end(key,true);
  }
  function target(pt){
    if(tray){
      const ball=tray.pick(pt);
      return ball?{pt,ball,soft:!!ball.gel}:null;
    }
    if(clay&&shell.exposed(pt.x,pt.y)){
      return (body??clay).hit(pt.x,pt.y)?{pt,soft:true}:null;
    }
    if(hit(pt.x,pt.y))return {pt};
    // Near misses and the centre of a ring snap to the visible rim.
    const radius=flavors[id].ring?.54:.093;
    for(let r=.03;r<=radius;r+=.03)for(let n=0;n<12;n++){
      const x=pt.x+r*Math.cos(n*Math.PI/6),y=pt.y+r*Math.sin(n*Math.PI/6);
      if(hit(x,y))return {pt:{x,y}};
    }
    return null;
  }
  function commit(g){
    clearTimeout(g.timer);gesture=null;
    if(!g.aim||g.moved)return;
    start(g.id,g.aim.pt,g.pressure,g.aim.ball);
    if(!tray)pointers.get(g.id).start=g.time;
  }
  function beginGesture(e){
    if(e.button!==0||pointers.size>=2)return;
    const handle=e.currentTarget===orbit;
    if(gesture){
      if(gesture.moved||!gesture.aim)return;
      commit(gesture);
    }
    if(handle&&pointers.size)return;
    e.preventDefault();
    applyView();
    const aim=handle?null:target(local(e.clientX,e.clientY));
    if(!aim&&tray?.mount?.overhead)return;
    if(!aim&&pointers.size)return;
    sfx.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    const g=gesture={aim,handle,id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),
      pressure:e.pressure,fromX:azimuth,fromY:elevation};
    // Stretch a visible filling immediately. Only a crust touch needs to
    // distinguish the start of a turn from the start of a sustained press.
    if(aim){
      if(pointers.size||aim.soft||tray?.mount)commit(g);
      else g.timer=setTimeout(()=>commit(g),165);
    }
  }
  function moveGesture(e){
    const g=gesture;
    if(g?.id===e.pointerId){
      const x=e.clientX-g.x,y=e.clientY-g.y;
      if(!g.moved&&x*x+y*y<49)return;
      clearTimeout(g.timer);g.moved=true;
      const speed=5.5/Math.min(650,bounds.width);
      rotateTo(g.fromX+x*speed,g.fromY+y*speed);
      return;
    }
    const p=pointers.get(e.pointerId);if(!p)return;
    const pos=local(e.clientX,e.clientY);
    if(body&&!p.soft&&Math.hypot(pos.x-p.x0,pos.y-p.y0)>.008){
      body.grab(p,performance.now(),true);
    }
    rub(p,pos.x,pos.y,performance.now());
    p.x=clamp(pos.x,-reach.side,reach.side);
    p.y=clamp(pos.y,tray?.mount&&!tray.mount.overhead?baseY-tray.desk.halfDepth:-1.15,reach.top);
    if(tray?.mount)tray.mount.track(p,performance.now());
    p.pressure=e.pressure;body?.track(p,performance.now());request();
  }
  function quarterTurn(){
    if(!pointers.size)rotateTo(turned()?0:Math.PI/2,0);
  }
  function finishGesture(e){
    const canceled=e.type!=='pointerup';
    if(gesture?.id===e.pointerId){
      const g=gesture;
      clearTimeout(g.timer);gesture=null;
      if(canceled)return;
      if(g.moved)return;
      if(g.handle){quarterTurn();return;}
      commit(g);
    }
    end(e.pointerId,canceled);
  }
  for(const el of [stage,orbit]){
    el.addEventListener('pointerdown',beginGesture);
    el.addEventListener('pointermove',moveGesture);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,finishGesture);
  }
  orbit.onclick=e=>{if(e.detail===0)quarterTurn();};
  toy.oncontextmenu=e=>e.preventDefault();
  toy.onkeydown=e=>{
    if(!pointers.size&&e.key.startsWith('Arrow')&&!tray?.mount?.overhead){
      e.preventDefault();
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
      const dy=Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp');
      rotateTo(azimuth+dx*Math.PI/8,elevation+dy*Math.PI/8);
    }
    if(e.key===' '||e.key==='Enter'){
      e.preventDefault();if(e.repeat)return;
      applyView();
      if(tray)start('kbd',{x:0,y:.16});
      else{
        const aim=target({x:0,y:.16});
        if(aim)start('kbd',aim.pt);
      }
    }
  };
  toy.onkeyup=e=>{if(e.key===' '||e.key==='Enter')end('kbd');};
  toy.onblur=()=>end('kbd',true);
  window.addEventListener('resize',measure);
  window.addEventListener('blur',cancelAll);
  document.addEventListener('visibilitychange',()=>{
    cancelAll();
    if(document.hidden){cancelAnimationFrame(frame);frame=0;clearTimeout(blinkTimer);}
    else {measure();blink();}
  });
  toy.addEventListener('webglcontextlost',e=>e.preventDefault());
  toy.addEventListener('webglcontextrestored',()=>{
    renderer=SugarToy.create(toy);
    if(tray?.mount)tray.mount.attach(renderer);else if(!tray)renderer.choose(id);
    measure();
  });

  // A mouse and most phones report the same pressure on every event. Holding
  // builds force on all screens. A measured rise or inward pinch speeds it up.
  function press(p,now,closing,pair) {
    const elapsed=now-p.start;
    const travel=Math.hypot(p.x-p.ox,p.y-p.oy);
    const force=clamp((p.pressure-p.beginForce)*1.68,0,.8);
    p.charge=Math.max(p.charge,clamp(elapsed/425+force+closing*1.27+Math.min(.39,travel*.68),0,1));
    if(!p.open){
      const stage=p.charge<.31?1:p.charge<.65?2:3;
      if(stage>p.level)etch(p,stage);
      if(elapsed>=124&&p.charge>=1)openShell(p,pair?3:4,now,pair);
    }else if(now>=p.next){
      // Hold to peel in depth first, then accelerate through neighbouring chips.
      openShell(p,p.rounds<3?(pair?3:4):pair?7:Math.min(13,5+Math.floor(p.rounds/2)),now,pair);
    }
  }
  function applyHand(f,p,dt,now) {
    let x=0,y=0,depth=0,compression=0;
    if(p?.soft){
      x=p.x-p.x0;y=p.y-p.y0;
      const length=Math.hypot(x,y);
      x=clamp(p.ox+x,-clay.xx,clay.xx)-p.ox;
      y=clamp(p.oy+y,clay.cy-clay.yy,clay.cy+clay.yy)-p.oy;
      const squish=Math.max(0,1-length*3.9);
      depth=.42*squish;
      compression=.11*squish;
      if(now-p.lastStretch>147&&Math.hypot(p.x-p.lastX,p.y-p.lastY)>.27){
        sfx.squish(.38,p.x);p.lastStretch=now;p.lastX=p.x;p.lastY=p.y;
      }
    }else if(p){
      depth=.18+.68*p.charge;
      compression=.07+.32*p.charge;
    }
    for(const s of [f.x,f.y]){
      s.k=p?940:238;s.c=p?44:(reduced?31:11.5);
    }
    f.grip[2]=tick(f.x,x,dt);f.grip[3]=tick(f.y,y,dt);
    f.dent[2]=tick(f.force,depth,dt);
    return compression;
  }
  function peelBall(b){
    showProgress();
    chips.ball(b);
    if(tray.sealed&&b.depth===3){
      syrup.burst(b,tray);
      sfx.popJuice(.85,b.x);
    }
    if(!tray.remaining){
      celebrate(b.x,b.y,21);sfx.finish(b.x);
    }else{
      sfx.crack(b.gel?.9:.46,tray.remaining/100,b.x,'hold');
      if(b.gel)sfx.squish(.5,b.x);
    }
    if(enabled&&navigator.vibrate)navigator.vibrate(b.gel?12:6);
  }
  function update(now) {
    frame=0;
    applyView();
    const dt=clamp((now-last)/1000,.003,.042);last=now;
    if(tray){
      const moving=tray.update(now,dt,peelBall);
      const t=(now-popAt)/1000;
      if(t>=.4||reduced)popAt=0;
      if(tray.dirty||dirty||popAt)tray.draw(popAt?1-.28*Math.exp(-11*t)*Math.cos(19*t):1);
      dirty=!!popAt;
      if(particles.length||chips.visible||syrup?.visible)animateBits(dt);
      if(moving||particles.length||chips.active||syrup?.active||popAt)request();
      return;
    }
    const fingers=[...pointers.values()], down=fingers.length;
    let pin=0,closing=0;
    if(down===2) {
      const [a,b]=fingers;
      closing=Math.max(0,pivot-Math.hypot(a.x-b.x,a.y-b.y));
      pin=clamp(closing*(shell.remaining?.5:.26),0,.42);
    }
    for(const p of fingers){
      if(!shell.remaining)break;
      const shift=Math.hypot(p.x-p.x0,p.y-p.y0);
      if(p.soft){
        if(shift>.07)p.dragged=true;
        // Staying on a hole opens its rim. Once a drag starts it remains a pull.
        if(!p.dragged&&now-p.start>650){
          p.soft=false;p.open=true;p.charge=1;p.next=now;
          if(!fingers.some(f=>f.soft))clay.release();
        }
      }else if(p.open&&shift>.093){
        if(shell.exposed(p.ox,p.oy))grip(p,now);
        else if(hit(p.x,p.y)){
          p.ox=p.x0=p.x;p.oy=p.y0=p.y;
          p.finger.dent[0]=p.x;p.finger.dent[1]=p.y;
        }
      }
      if(!p.soft)press(p,now,closing,down===2);
    }
    if(down&&now-lastHonk>1230&&(!finishAt||now-finishAt>650)){
      honk(fingers[0].x,now,true);
    }
    const held=fingers.filter(p=>p.soft);
    const flowing=body?body.step(held,dt,now):clay?.move(held,dt);
    if(!shell.remaining){
      for(const p of fingers){
        if(!p.soft)continue;
        if(now-(p.lastStretch||0)>155&&Math.hypot(p.x-(p.lastX??p.x0),p.y-(p.lastY??p.y0))>.21){
          sfx.squish(.54,p.x);p.lastStretch=now;p.lastX=p.x;p.lastY=p.y;
        }
      }
      if(flowing||dirty){clay.draw();castShadow();}
      dirty=false;
      if(particles.length||chips.visible||syrup?.visible)animateBits(dt);
      if(flowing||particles.length||chips.active||syrup?.active||down)request();
      return;
    }
    const force=hands.map(f=>applyHand(f,fingers.find(p=>p.finger===f),dt,now));
    // As more wax falls away, its compression has less influence on the gel.
    // It reaches zero before the last chip so there is no final change of pose.
    const support=Math.max(0,1-layerCounts[2]/shell.total*1.08);
    const q=tick(squash,Math.max(...force),dt)*support, pp=tick(pinch,pin,dt)*support;
    // A slight roll toward the pressing finger changes the silhouette,
    // contact light and reflections without moving the plane of the gel.
    let dx=0,dy=0;
    if(!reduced)for(const p of fingers){
      const weight=p.soft?.05:.072+.082*p.charge;
      dx+=p.x*weight;dy+=(p.y-.24)*weight;
    }
    const tilt=[tick(yaw,clamp(dx,-.145,.145),dt)*support,
                tick(pitch,clamp(dy,-.118,.118),dt)*support];
    let scale=zoom;
    if(popAt&&now-popAt<400&&!reduced) {
      const t=(now-popAt)/1000;
      scale*=1-.28*Math.exp(-11*t)*Math.cos(19*t);
    } else popAt=0;
    const face=down?'press':blinkUntil>now?'blink':'smile';
    const moving=[squash,pinch,yaw,pitch,...hands.flatMap(f=>[f.force,f.x,f.y])].some(s=>s.v!==0);
    const honking=now>=lastHonk&&now-lastHonk<callLength?Math.sin(Math.PI*(now-lastHonk)/callLength)**.64:0;
    const unsettled=moving||!!popAt||honking>0||flowing;
    if(dirty||face!==expression||unsettled) {
      expression=face;
      pose=[q,0,lift,scale];
      const transform=projection(q,pp,scale);
      gelPose=transform;
      if(clay){
        // If the last visible opening turned away, there is no clipping path.
        // An empty Canvas fill can be a no-op even with destination-in.
        slimeCanvas.hidden=!shell.hasOpening;
        const [a,b,c,d,tx,ty]=transform;
        slimeCanvas.style.transform=q||pp||scale!==zoom?
          'matrix('+[a,b,c,d,tx*bounds.width,ty*bounds.width].join(',')+')':'';
        if(shell.hasOpening&&(dirty||flowing||moving)){
          const raised=Math.min(1,support*5);
          const grips=hands.map(({grip:[x,y,dx,dy]})=>[x,y,dx*raised,dy*raised]);
          clay.draw(shell.holes,grips,shell.lip);
        }
      }
      const contact=projector.contact, gap=Math.max(0,contact.low-baseY);
      const width=clamp(contact.span+.2*gap,.54,1.03)/.78*(scale+.17*q);
      shadow.style.opacity=String(1/(1+gap*2.7));
      shadow.style.transform='translateX('+((.76*contact.x+.13*tilt[0])*unit)+'px) scale('+width+','+(.85+gap)+')';
      renderer.draw({expression,view,mask:version?shell.canvas:null,version,pose,honking,tilt,stretch:[0,0,pp,angle],
        one:hands[0].dent,two:hands[1].dent,transform});
      dirty=unsettled;
    }
    if(particles.length||chips.visible||syrup?.visible)animateBits(dt);
    if(unsettled||particles.length||chips.active||syrup?.active||face!=='smile'||down)request();
  }
  choose(flavors.findIndex(item=>item.cue==='goose'));
})();
