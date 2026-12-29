(() => {
  'use strict';
  // Close-up Foley supplies the brittle fractures. Add short resonances in the
  // same buffer so the material responds to each finger without scheduling lag.
  const rate=24000, tau=2*Math.PI;
  const rand=(a,b)=>a+Math.random()*(b-a);
  const clamp=(x,limit=1)=>Math.min(limit,Math.max(0,x));
  const bank={}, recent={};
  let ctx, output, enabled=true, last={}, anchor=-9;
  const profiles={
    candy: {bank:'crisp',speed:1.06,body:355,wet:.04,echo:.11},
    fruit: {bank:'crisp',speed:.83,body:248,wet:.62,echo:.025},
    wafer: {bank:'food',speed:.92,body:296,wet:0,echo:.035},
    soda:  {bank:'crisp',speed:1.22,body:388,wet:.36,echo:.145},
    toy:   {bank:'food',speed:1.12,body:460,wet:0,echo:.18}
  };
  let model=profiles.candy, tuning=1, cue;
  function select(material,pitch=1,signature) {
    model=profiles[material]||profiles.candy;tuning=pitch;cue=signature;
  }
  function unlock() {
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||!enabled)return;
    try{
      if(!ctx||ctx.state==='closed'){
        ctx=new Audio({latencyHint:'interactive'});
        last={};anchor=-9;
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-13;
        limiter.knee.value=9;
        limiter.ratio.value=5;
        limiter.attack.value=.002;
        limiter.release.value=.085;
        output=ctx.createGain();
        output.connect(limiter);limiter.connect(ctx.destination);
        const prime=ctx.createBufferSource();
        prime.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
        prime.connect(output);prime.start();
      }
      if(ctx.state!=='running')ctx.resume()?.catch(()=>{});
    }catch{output=null;}
  }
  function setEnabled(value){
    if(enabled===!!value)return;
    enabled=!!value;
    if(enabled)unlock();
    if(output)output.gain.setTargetAtTime(enabled?1:0,ctx.currentTime,.005);
  }
  function play(key,gap,duration,pan,draw){
    if(!enabled||!output||ctx.state==='closed')return;
    const now=ctx.currentTime;
    if(now-last[key]<gap)return;
    last[key]=now;
    const b=ctx.createBuffer(1,Math.ceil(duration*rate),rate), s=b.getChannelData(0);
    draw(s);
    const overlap=now-anchor;
    anchor=now;
    const level=key==='finish'||key==='honk'?1:.62+.38*clamp(overlap/.16);
    for(let i=0;i<s.length;i++) {
      const val=s[i]*level*Math.min(1,(s.length-1-i)/420);
      s[i]=Math.abs(val)<.7 ? val : Math.sign(val)*(.7+.25*Math.tanh((Math.abs(val)-.7)*4));
    }
    const source=ctx.createBufferSource();source.buffer=b;
    if(ctx.createStereoPanner&&pan){
      const p=ctx.createStereoPanner();
      p.pan.value=Math.min(.55,Math.max(-.55,pan*.49));
      source.connect(p);p.connect(output);
      source.onended=()=>p.disconnect();
    }else source.connect(output);
    source.start();
  }

  // Avoid immediate repeats even if the player keeps pressing one spot.
  function sample(s,time,group,gain,speed,first=false,variant){
    const clips=window.CandyFoley[group];
    let idx=first?0:Math.floor(Math.random()*clips.length);
    if(idx===recent[group])idx=(idx+1+Math.floor(Math.random()*(clips.length-1)))%clips.length;
    if(variant!==undefined)idx=variant;
    recent[group]=idx;
    const key=group+idx;
    if(!bank[key]){
      const raw=atob(clips[idx]), pcm=new Float32Array(raw.length/2);
      for(let i=0;i<pcm.length;i++){
        const code=raw.charCodeAt(i*2)+raw.charCodeAt(i*2+1)*256;
        pcm[i]=(code>=32768?code-65536:code)/32768;
      }
      bank[key]=pcm;
    }
    const pcm=bank[key];
    for(let i=Math.floor(time*rate),t=0;i<s.length&&t<pcm.length-1;i++,t+=speed) {
      const j=t|0;
      s[i]+=gain*(pcm[j]+(pcm[j+1]-pcm[j])*(t-j));
    }
  }
  function tone(s,time,gain,from,to,decay,glide){
    const start=Math.round(time*rate),end=Math.min(s.length,Math.ceil(start+6*decay*rate));
    const drop=Math.exp(-1/(decay*rate)),shift=Math.exp(-1/(glide*rate));
    const step=tau*to/rate;let delta=tau*(from-to)/rate,phase=0;
    for(let i=start;i<end;i++){
      s[i]+=Math.sin(phase)*gain;
      phase+=step+delta;delta*=shift;gain*=drop;
    }
  }
  function touch(s,time,amp,hz){
    tone(s,time,amp*.9,hz*1.54,hz*.46,.014,.006);
    tone(s,time,amp*.35,hz*2.1,hz*1.09,.009,.003);
  }
  function bubble(s,t,amp,hz){
    tone(s,t,.55*amp,hz*.56,hz*1.75,.016,.02);
    tone(s,t,.16*amp,hz*1.25,hz*3.23,.008,.021);
  }
  function flakes(s,t,duration,n,gain,pitch){
    for(let i=0;i<n;i++){
      const p=Math.random(),delay=t+p*p*duration;
      const hz=rand(1000,2900)*pitch;
      const amp=gain*rand(.19,.6)*(1-.64*p);
      tone(s,delay,amp,hz*1.4,hz,.0028,.0014);
      tone(s,delay,.53*amp,hz*.6,hz*.39,.004,.003);
    }
  }
  function puff(s,t,amplitude,decay) {
    const start=Math.floor(t*rate);
    let smooth=0,prev=0;
    for(let i=start;i<s.length;i++){
      const v=(i-start)/rate;
      smooth+=.65*(rand(-1,1)-smooth);
      prev+=.11*(smooth-prev);
      s[i]+=(smooth-prev)*amplitude*Math.min(1,v/.002)*Math.exp(-v/decay);
    }
  }
  // Short identifying sounds when picking an object and when it opens.
  function signature(s,t,gain){
    if(cue==='bell'){
      for(const [offset,hz] of [[0,1112],[.085,1325]]) {
        touch(s,t+offset,.07*gain,851);
        for(const [multiple,level,decay] of [[1,.114,.081],[1.014,.07,.08],[2.62,.053,.045],[4.4,.021,.027]])
          tone(s,t+offset,level*gain,hz*multiple,hz*multiple,decay,.001);
      }
    }else if(cue==='camera'){
      for(const [offset,hz] of [[0,445],[.074,327],[.109,699]]){
        touch(s,t+offset,.31*gain,hz);
        puff(s,t+offset,.5*gain,.007);
        flakes(s,t+offset,.021,7,.22*gain,.75);
      }
      puff(s,t+.135,.19*gain,.056);
    }else if(cue==='fizz'){
      touch(s,t,.25*gain,414);
      tone(s,t+.022,.12*gain,1410,1222,.039,.005);
      puff(s,t+.027,.39*gain,.109);
      for(let j=0;j<16;j++)bubble(s,t+rand(.067,.264),rand(.043,.128)*gain,rand(375,1210));
    }else if(cue==='pixel'){
      for(const [delay,hz] of [[0,437],[.076,871]]){
        for(const harmonic of [1,3,5])
          tone(s,t+delay,gain*.17/harmonic,hz*harmonic,hz*harmonic,.042,.002);
      }
    }else if(cue==='goose'){
      sample(s,t,'honk',gain*.55,1.11,false,2);
    }
  }
  // A real squeeze can reach both fingers within one audio frame.
  function honk(x,short=false){
    if(cue!=='goose')return;
    play('honk',.33,.55,x,s=>{
      const variant=short?2:(recent.honk===0?1:0);
      sample(s,0,'honk',short?.54:.64,rand(.98,1.11),false,variant);
    });
  }
  function fissure(stage,x){
    play('fissure',.066,.101,x,s=>{
      const pitch=tuning*model.speed*rand(.96,1.16);
      const level=stage===1?.52:.33;
      touch(s,0,.14*level,model.body*pitch);
      sample(s,0,model.bank,level,1.29*pitch);
      flakes(s,.002,.052,stage+3,.21*level,pitch);
    });
  }
  function fracture(s,force,left,mode){
    const speed=tuning*model.speed*rand(.93,1.08)*(.93+.18*left);
    const gain=(.38+.51*force)*(mode==='slide'?.90:1);
    sample(s,0,model.bank,gain,speed,mode==='tap'&&left>.87);
    if(mode==='pinch')sample(s,.037,model.bank,.49*gain,speed*.78);
    if(model.wet>.1)sample(s,rand(.024,.047),'soft',model.wet*gain,rand(.89,1.25));
    const hz=model.body*tuning*rand(.91,1.1);
    touch(s,0,.225*gain,hz);
    tone(s,.003,model.echo*gain,hz*2.56,hz*2.2,.013,.004);
    flakes(s,.005,.089,Math.ceil(3+6*force),.19*gain,speed);
    if(model.wet>.12)bubble(s,rand(.045,.096),model.wet*.46*gain,hz*1.26);
    if(left<.35&&force>.43)sample(s,.041,'soft',.24,speed*.85);
  }
  function crack(strength=1,left=1,x=0,mode='tap'){
    play('crack',.038,.33,x,s=>fracture(s,clamp(strength),left,mode));
  }
  function squish(strength=.85,x=0,release=false){
    play('soft',release?.038:.071,.34,x,s=>{
      const f=.32+.62*clamp(strength);
      const pitch=rand(.83,1.15)*tuning;
      sample(s,0,'soft',f*.78,pitch*(release?1.37:.95));
      if(!release)touch(s,0,.125*f,196*pitch);
      bubble(s,release?.004:.026,f*(release?.54:.36),pitch*(release?495:323));
      if(strength>.55)bubble(s,rand(.078,.146),.16*f,pitch*445);
    });
  }
  // Texture follows finger speed. A stroke excites many irregular contacts
  // inside one short buffer, keeping the audio node count low on phones.
  function rub(power=.65,x=0,wax=false){
    const {salt,glitter,beads}=window.Mix??{};
    const count=+!!salt + +!!glitter + +!!beads + +!!wax;
    if(!count||power<=0)return;
    const force=clamp(power),gain=(.48+.52*force)/Math.sqrt(count);
    play('rub',.064,.164,x,s=>{
      if(glitter){
        // Thin foil creates a soft rustle with very short bright flecks.
        let low=0;
        const speed=rand(64,91);
        for(let i=0;i<s.length;i++){
          const t=i/rate,v=rand(-1,1);
          low+=.54*(v-low);
          const brush=Math.min(1,t*144)*Math.exp(-t*15)*(.77+.23*Math.sin(speed*t));
          s[i]+=(v-low)*brush*.36*gain;
        }
        flakes(s,.004,.105,4+Math.round(force*6),.13*gain,1.56);
      }
      if(salt){
        // Crystals fracture in clusters, with tiny clicks on the tail.
        for(let j=0;j<6+Math.floor(force*6);j++){
          const t=rand(0,.102),a=rand(.11,.31)*gain,hz=rand(1250,3490);
          tone(s,t,a,hz*1.68,hz,.0032,.0013);
          puff(s,t,.79*a,.004);
          tone(s,t+rand(.002,.008),a*.71,hz*.81,hz*.45,.0034,.0015);
        }
      }
      if(beads){
        // Rounded inclusions knock together in damped pairs.
        for(let j=0;j<2+Math.round(force*2);j++){
          const t=rand(0,.094),a=rand(.22,.39)*gain,hz=rand(422,809);
          touch(s,t,a,hz);
          tone(s,t,.52*a,hz*2.4,hz*2.08,.004,.002);
          touch(s,t+rand(.007,.018),.5*a,hz*.83);
        }
      }
      if(wax){
        // Broken shell shards crunch more coarsely than salt.
        sample(s,rand(0,.017),'crisp',gain*.54,rand(.72,1.02));
        flakes(s,.006,.095,7,.24*gain,.72);
        puff(s,.005,.34*gain,.029);
      }
    });
  }
  function popJuice(strength=1,x=0){
    const f=clamp(strength);
    if(!f)return;
    play('juice',.095,.32,x,s=>{
      // Pressure releases just behind the crack. The thick centre lands
      // first, then smaller beads split off over a short, uneven interval.
      const gain=Math.sqrt(f),pitch=rand(.91,1.07)*tuning;
      tone(s,.009,.48*gain,385*pitch,104*pitch,.033,.011);
      bubble(s,.015,.56*gain,305*pitch);
      puff(s,.017,.35*gain,.023);
      for(let i=0;i<3+Math.floor(f*5);i++){
        const d=Math.random(),t=.044+d*d*.151;
        const level=rand(.13,.26)*gain*(1-.55*d);
        bubble(s,t,level,rand(362,820)*pitch);
        puff(s,t,.69*level,.01);
      }
    });
  }
  function slap(strength=1,x=0){
    const f=clamp(strength);
    if(!f)return;
    play('slap',.085,.28,x,s=>{
      // The table's upper resonance keeps the thump audible on phone
      // speakers. A harder landing squeezes out a brighter, wider slap.
      const gain=Math.sqrt(f),pitch=rand(.95,1.05)*(1.12-.22*f);
      tone(s,0,.44*gain,185*pitch,83*pitch,.048,.009);
      tone(s,.001,.27*gain,334*pitch,192*pitch,.03,.006);
      puff(s,0,.61*f,.011);
      const edge=.023-.015*f;
      touch(s,edge,.29*gain,321*pitch);
      puff(s,edge,.33*gain,.022);
      bubble(s,edge+.009,.25*gain,254*pitch);
      for(let i=0;i<2+Math.floor(f*4);i++){
        const t=edge+rand(.006,.078);
        puff(s,t,rand(.08,.21)*f,.007);
        bubble(s,t,rand(.051,.14)*f,rand(350,730));
      }
    });
  }
  function finish(x=0) {
    play('finish',.26,.65,x*.4,s=>{
      fracture(s,.97,.04,'tap');
      sample(s,.06,'soft',.55,.87);
      flakes(s,.048,.25,24,.23,1.16);
      bubble(s,.123,.51,334);
      if(cue){signature(s,.218,1);return;}
      bubble(s,.217,.35,495);
      bubble(s,.32,.29,630);
      bubble(s,.403,.16,544);
    });
  }
  function swap() {
    play('swap',.07,cue?.355:.2,0,s=>{
      if(cue){signature(s,0,.79);return;}
      touch(s,0,.11,334);
      bubble(s,.016,.43,418*tuning);
      bubble(s,.088,.18,584*tuning);
    });
  }
  function pluck(key,x){
    play('pluck',.038,.137,x*.74,s=>{
      if(key){
        touch(s,0,.34,618);
        sample(s,.004,'food',.19,1.48);
        touch(s,.029,.19,339);
      }else{
        sample(s,0,'soft',.27,1.59);
        bubble(s,.009,.44,rand(278,372));
        touch(s,.004,.17,420);
      }
    });
  }
  window.CrispAudio={select,unlock,setEnabled,crack,squish,rub,popJuice,slap,finish,swap,honk,fissure,pluck};
})();
