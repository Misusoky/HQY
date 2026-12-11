/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}-meal-table.webp?v=${id==='xuanlu'?83:id==='bisha'?74:76}`:null;
  // 琴案、食盒、床榻均钉在画卷上，不跟着视口漂移。
  const bedPoints={suju:[.84,.62],qingling:[.83,.65],bisha:[.82,.64],xuanlu:[.85,.65],zhuwei:[.82,.70],zixiao:[.81,.64]};
  // 朱蝶停在花枝边；每张长景都用原画坐标，而不是屏幕坐标。
  const butterflyPoints={suju:[.575,.377],qingling:[.625,.370],bisha:[.622,.368],xuanlu:[.645,.270],zhuwei:[.617,.376],zixiao:[.600,.376]};
  const layoutPoints={hsCraft:[.22,.72],hsOut:[.375,.43],hsCourtyard:[.39,.55],hsAllowance:[.15,.61]};
  const furniture={
    suju:{hsSkills:[.53,.61],hsMeal:[0.418,0.799],hsIntrigue:[.105,.49]},
    qingling:{hsSkills:[.53,.62],hsMeal:[0.414,0.802],hsIntrigue:[.105,.49]},
    bisha:{hsSkills:[.55,.62],hsMeal:[.414,.792],hsIntrigue:[.11,.49]},
    xuanlu:{hsSkills:[.795,.778],hsMeal:[0.413,0.793],hsIntrigue:[.11,.50]},
    zhuwei:{hsSkills:[.51,.63],hsMeal:[0.404,0.802],hsIntrigue:[.10,.49]},
    zixiao:{hsSkills:[.52,.65],hsMeal:[.414,.800],hsIntrigue:[.11,.49]}
  };
  function projectProp(room,key,canvasWidth,viewWidth,viewHeight,ratio=1){
    const point=key==='hsButterfly'?(butterflyPoints[room]||butterflyPoints.suju):key==='hsRest'?(bedPoints[room]||bedPoints.suju):((furniture[room]||furniture.suju)[key]||layoutPoints[key]);
    if(!point)return null;
    const [x,y]=point,paintHeight=canvasWidth/ratio;
    const left=key==='hsRest'?Math.max(56,canvasWidth-viewWidth+56):56;
    return {x:Math.min(canvasWidth-56,Math.max(canvasWidth*x,left)),y:viewHeight-paintHeight*(1-y)};
  }
  const projectBed=(room,w,vw,vh,r)=>projectProp(room,'hsRest',w,vw,vh,r);
  const panOffset=(left,delta,limit)=>Math.max(0,Math.min(left+delta,Math.max(0,limit)));
  let viewport,canvas,picture,original,target='',loaded='',ready=false,revision=0,room='suju',ratio=1;
  const limit=()=>Math.max(0,viewport.scrollWidth-viewport.clientWidth);
  function scrollTo(left,animate){
    if(!viewport?.clientWidth)return;
    viewport.scrollTo({left,behavior:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
  }
  function nudge(dir){
    if(!ready)return;
    scrollTo(panOffset(viewport.scrollLeft,dir*viewport.clientWidth*.62,limit()),true);
  }
  function setReady(on){
    ready=on;viewport.toggleAttribute('data-room-ready',on);
    if(typeof UI!=='undefined')UI.layoutHotspots();
    if(on&&typeof Game!=='undefined'&&document.body.classList.contains('guide-active')&&revealHotspot(Game._tutorialTarget)){
      Game._tutorialPosition(false,true);
    }
  }
  function init(){
    if(viewport)return;
    viewport=document.getElementById('homePan');if(!viewport)return;
    canvas=document.getElementById('homeRoomCanvas');
    original=canvas.querySelector('.homebg');
    picture=document.getElementById('homeRoomPanorama');
    // 浏览器完成宽度重排后，再把热区对到长景上的物件。
    if(typeof ResizeObserver==='function'){
      new ResizeObserver(()=>{if(ready&&typeof UI!=='undefined')UI.layoutHotspots()}).observe(canvas);
    }
    viewport.addEventListener('keydown',e=>{
      if(!ready||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
      e.preventDefault();nudge(e.key==='ArrowLeft'?-1:1);
    });
  }
  function sync(id){
    init();if(!picture)return;
    const url=imageFor(id)||imageFor('suju');
    if(url===target&&ready)return; // 房内状态刷新不得挪动视点。
    if(welcome?.started)cancelGreeting();
    target=url;room=imageFor(id)?id:'suju';const seq=++revision;
    if(url===loaded){setReady(true);return}
    scrollTo(0,false);setReady(false);
    const img=new Image();
    img.onload=()=>{
      if(seq!==revision)return;
      picture.style.backgroundImage=`url("${url}")`;
      ratio=img.naturalWidth/img.naturalHeight;
      canvas.style.setProperty('--home-picture-ratio',ratio);
      loaded=url;scrollTo(0,false);setReady(true);
    };
    img.onerror=()=>{if(seq===revision)setReady(false)};
    img.src=url;
  }
  function main(){
    // 事发简报仍可使用另一个场景原图，不让住处横景覆盖它。
    init();if(!viewport)return;
    cancelGreeting();revision++;scrollTo(0,false);setReady(false);
  }
  function art(){return ready?picture:original||null}
  function hotspotAnchor(key){
    if(!ready||!viewport.clientWidth||!canvas.clientWidth)return null;
    return projectProp(room,key,canvas.clientWidth,viewport.clientWidth,viewport.clientHeight,ratio);
  }
  function revealHotspot(selector){
    if(!ready||!selector||!/^#hs[A-Z][a-zA-Z]+$/.test(selector))return false;
    const spot=canvas.querySelector(selector);
    if(!spot)return false;
    const x=spot.offsetLeft,w=viewport.clientWidth;
    const force=['#hsIntrigue','#hsSkills','#hsMeal','#hsRest'].includes(selector);
    if(force||x<viewport.scrollLeft+52||x>viewport.scrollLeft+w-52){
      scrollTo(panOffset(0,x-w*.53,limit()),false);
    }
    return true;
  }
  // 只在继续旧档时叫一次。飞行动效不盖住按钮，也不拦原来的房间操作。
  function greet(owner){
    init();
    if(!viewport||!butterflyGreetingEligible(owner))return;
    cancelGreeting();
    const home=document.getElementById('screen-main'),spot=document.getElementById('hsButterfly');
    if(!spot||!home)return;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const blocked=()=>document.querySelector('.restmodal.on,dialog[open],.sheet.on,#chatview.on,#placeview.on,#mapview.on,#cityview.on');
    const active=()=>state===owner&&home.classList.contains('active')&&!owner.tutorialOpening;
    const run=welcome={owner,spot,frame:0,timer:0,timeout:performance.now()+30000};
    const cancel=()=>{if(welcome===run)cancelGreeting()};
    const touch=e=>{if(run.started||(!blocked()&&e.target.closest?.('#homePan, #screen-main .tabbar, #globalbar')))cancel()};
    run.stop=()=>{
      document.removeEventListener('pointerdown',touch,true);
      document.removeEventListener('keydown',onKey,true);
      window.removeEventListener('resize',cancel);
      motion.removeEventListener?.('change',cancel);
    };
    function onKey(e){if(run.started||e.target===viewport)cancel()}
    document.addEventListener('pointerdown',touch,true);
    document.addEventListener('keydown',onKey,true);
    window.addEventListener('resize',cancel);
    motion.addEventListener?.('change',cancel);
    const check=()=>{
      if(welcome!==run)return;
      if(!active()||!butterflyGreetingEligible(owner)||performance.now()>run.timeout){cancel();return}
      if(!ready||phase!=='FOCUS_SELECT'||blocked()||document.hidden){
        run.timer=setTimeout(check,100);return;
      }
      const w=viewport.clientWidth,h=viewport.clientHeight,x=spot.offsetLeft,y=spot.offsetTop;
      if(!w||!h){run.timer=setTimeout(check,100);return}
      const from=viewport.scrollLeft;
      const to=x-from>=38&&x-from<=w-38?from:panOffset(0,x-w*.23,limit());
      rememberButterflyGreeting(owner);
      if(motion.matches){scrollTo(to,false);cancel();return}
      const upper=Math.max(82,(document.getElementById('globalbar')?.offsetHeight||0)+36);
      const floor=Math.min(h-116,Math.max(upper+34,h*.53));
      const middle=(upper+floor)/2,rise=(floor-upper)*.48;
      const finishX=x-to;
      const loop=[
        [w*.12,middle+rise*.52,-17,.68],
        [w*.36,middle-rise*.55,11,.86],
        [w*.71,middle-rise,24,.93],
        [w*.82,middle+rise*.20,-4,1.01],
        [w*.56,middle+rise,-20,.98],
        [w*.29,middle+rise*.03,-22,.87],
        [w*.48,middle-rise*.12,18,.95],
        [finishX,y,0,1]
      ];
      const mix=(a,b,p)=>a+(b-a)*p;
      const curve=(a,b,c,d,p)=>.5*((2*b)+(-a+c)*p+(2*a-5*b+4*c-d)*p*p+(-a+3*b-3*c+d)*p*p*p);
      run.started=true;
      spot.toggleAttribute('data-flying',true);
      const start=performance.now(),duration=2650;
      const draw=now=>{
        if(welcome!==run)return;
        if(!active()||!ready||phase!=='FOCUS_SELECT'||blocked()||document.hidden){cancel();return}
        const t=Math.max(0,Math.min(1,(now-start)/duration));
        const track=Math.min(6.999999,t*7),i=Math.floor(track),p=track-i;
        const a=loop[Math.max(0,i-1)],b=loop[i],c=loop[i+1],d=loop[Math.min(7,i+2)];
        const blend=Math.max(0,Math.min(1,(t-.55)/.45));
        if(to!==from)scrollTo(mix(from,to,blend*blend*(3-2*blend)),false);
        const vx=Math.max(21,Math.min(w-21,curve(a[0],b[0],c[0],d[0],p)));
        const vy=Math.max(upper-12,Math.min(h-92,curve(a[1],b[1],c[1],d[1],p)));
        const scale=mix(b[3],c[3],p),angle=mix(b[2],c[2],p);
        spot.style.transform=`translate(calc(-50% + ${viewport.scrollLeft+vx-x}px),calc(-50% + ${vy-y}px)) rotate(${angle}deg) scale(${scale})`;
        spot.style.opacity=Math.min(1,t*10);
        if(t>=1){if(to!==from)scrollTo(to,false);cancel();return}
        run.frame=requestAnimationFrame(draw);
      };
      draw(start);
    };
    run.timer=setTimeout(check,100);
  }
  let welcome=null;
  function cancelGreeting(){
    if(!welcome)return;
    const run=welcome;welcome=null;
    clearTimeout(run.timer);
    if(run.frame)cancelAnimationFrame(run.frame);
    run.stop?.();
    run.spot.removeAttribute('data-flying');
    run.spot.style.removeProperty('transform');
    run.spot.style.removeProperty('opacity');
  }
  function resetView(){cancelGreeting();scrollTo(0,false)}
  return {sync,main,art,panOffset,imageFor,hotspotAnchor,projectBed,projectProp,revealHotspot,resetView,greet,init};
})();
RoomPan.init();
