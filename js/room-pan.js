/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}-meal-table.webp?v=517`:null;
  // 六幅画使用同一构图。坐标是画面本身的比例，不随窗口滚动或改变屏幕方向。
  const layoutPoints={
    hsAllowance:[.060,.682],hsIntrigue:[.152,.804],hsCraft:[.330,.789],
    hsDressing:[.134,.501],hsOut:[.432,.404],hsCourtyard:[.432,.636],
    hsMeal:[.498,.789],hsSkills:[.627,.677],hsRest:[.926,.638],
    hsButterfly:[.817,.555],hsScroll:[.785,.703]
  };
  // 横放时签条大小不随画幅等比缩小，把书案上的两枚签错开，仍落在书案范围。
  const shortLayoutPoints={hsIntrigue:[.238,.804],hsCraft:[.357,.789]};
  function projectProp(room,key,canvasWidth,viewWidth,viewHeight,ratio=16/9){
    if(!imageFor(room)||!Object.hasOwn(layoutPoints,key))return null;
    const [x,y]=(viewHeight<=540&&shortLayoutPoints[key])||layoutPoints[key],paintWidth=Math.min(canvasWidth,viewHeight*ratio);
    const left=key==='hsRest'?Math.max(56,canvasWidth-viewWidth+56):56;
    return {x:Math.min(canvasWidth-56,Math.max(paintWidth*x,left)),y:viewHeight*y};
  }
  const projectBed=(room,w,vw,vh,r)=>projectProp(room,'hsRest',w,vw,vh,r);
  const panOffset=(left,delta,limit)=>Math.max(0,Math.min(left+delta,Math.max(0,limit)));
  let viewport,canvas,picture,original,target='',loaded='',ready=false,revision=0,room='suju',ratio=16/9,centerPending=false,centerFrame=0;
  const limit=()=>Math.max(0,viewport.scrollWidth-viewport.clientWidth);
  function scrollTo(left,animate){
    if(!viewport?.clientWidth)return;
    viewport.scrollTo({left,behavior:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
  }
  function centerNow(){
    if(!centerPending||!ready||!viewport?.clientWidth||!viewport.clientHeight||centerFrame)return;
    // 等到新横景 flex 宽度与热区都完成布局；浏览器上一帧的滚动范围仍可能为 0。
    centerFrame=requestAnimationFrame(()=>{
      centerFrame=requestAnimationFrame(()=>{
        centerFrame=0;
        if(!centerPending||!ready||!viewport.clientWidth||!viewport.clientHeight)return;
        centerPending=false;
        viewport.scrollLeft=limit()/2;
        if(typeof Game!=='undefined'&&document.body.classList.contains('guide-active')&&revealHotspot(Game._tutorialTarget))Game._tutorialPosition(false,true);
      });
    });
  }
  function nudge(dir){
    if(!ready)return;
    scrollTo(panOffset(viewport.scrollLeft,dir*viewport.clientWidth*.62,limit()),true);
  }
  function setReady(on){
    ready=on;viewport.toggleAttribute('data-room-ready',on);
    if(typeof UI!=='undefined')UI.layoutHotspots();
    if(on)centerNow();
  }
  function init(){
    if(viewport)return;
    viewport=document.getElementById('homePan');if(!viewport)return;
    canvas=document.getElementById('homeRoomCanvas');
    original=canvas.querySelector('.homebg');
    picture=document.getElementById('homeRoomPanorama');
    // 浏览器完成宽度重排后，再把热区对到长景上的物件。
    if(typeof ResizeObserver==='function'){
      new ResizeObserver(()=>{if(ready&&typeof UI!=='undefined')UI.layoutHotspots();centerNow()}).observe(canvas);
    }
    viewport.addEventListener('keydown',e=>{
      if(!ready||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
      e.preventDefault();nudge(e.key==='ArrowLeft'?-1:1);
    });
  }
  function sync(id){
    init();if(!picture)return;
    const url=imageFor(id)||imageFor('suju');
    if(url===target)return; // 同一张图加载中也复用，避免重复刷新使旧回调失效、视点跳回左端。
    if(welcome?.started)cancelGreeting();
    target=url;room=imageFor(id)?id:'suju';const seq=++revision;centerPending=true;
    if(url===loaded){setReady(true);return}
    scrollTo(0,false);setReady(false);
    const img=new Image();
    img.onload=()=>{
      if(seq!==revision)return;
      picture.style.backgroundImage=`url("${url}")`;
      ratio=img.naturalWidth/img.naturalHeight;
      canvas.style.setProperty('--home-picture-ratio',ratio);
      loaded=url;setReady(true);
    };
    img.onerror=()=>{if(seq===revision){target='';setReady(false)}};
    img.src=url;
  }
  function main(){
    // 事发简报仍可使用另一个场景原图，不让住处横景覆盖它。
    init();if(!viewport)return;
    cancelGreeting();revision++;target='';centerPending=false;scrollTo(0,false);setReady(false);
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
      const to=from; // 飞蝶不改变刚回到住处时的居中视点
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
  function resetView(){init();if(!viewport)return;cancelGreeting();centerPending=true;centerNow()}
  return {sync,main,art,panOffset,imageFor,hotspotAnchor,projectBed,projectProp,revealHotspot,resetView,greet,init};
})();
RoomPan.init();
