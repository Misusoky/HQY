/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}-meal-table.webp?v=162`:null;
  const plantArtFor=room=>Object.hasOwn(plantPoints,room)?`assets/rooms/panorama/${room}-perch.webp?v=162`:null;
  // 琴案、食盒、床榻均钉在画卷上，不跟着视口漂移。
  const bedPoints={suju:[.873,.677],qingling:[.879,.665],bisha:[.856,.644],xuanlu:[.863,.643],zhuwei:[.857,.644],zixiao:[.874,.651]};
  // 各住处的盆底分别锚在床边，绘卷标记附着在盆栽上。
  const plantPoints={
    suju:[.748,.731,.089],qingling:[.685,.724,.080],bisha:[.746,.721,.084],
    xuanlu:[.699,.733,.080],zhuwei:[.711,.745,.081],zixiao:[.687,.724,.080]
  };
  // 每扇屏风的位置不同，梳妆签独立对准屏面，不能随着盆栽挪动。
  const dressingPoints={
    suju:[.681,.444],qingling:[.637,.441],bisha:[.670,.440],
    xuanlu:[.663,.445],zhuwei:[.659,.447],zixiao:[.649,.445]
  };
  function projectPlant(room,w,h,ratio=1){
    const profile=Object.hasOwn(plantPoints,room)?plantPoints[room]:null;
    if(!profile)return null;
    const [atX,ground,scale]=profile;
    const width=w*scale,height=width*2;
    const floor=h-(w/ratio)*(1-ground),x=w*atX-width*.44,y=floor-height*.975;
    return {x,y,width,floor,perchX:x+width*.78,perchY:y+height*.064};
  }
  const layoutPoints={hsCraft:[.16,.77],hsOut:[.295,.40],hsCourtyard:[.316,.58],hsAllowance:[.13,.57]};
  const furniture={
    suju:{hsSkills:[.55,.652],hsMeal:[.537,.837],hsIntrigue:[.073,.70]},
    qingling:{hsSkills:[.505,.700],hsMeal:[.513,.856],hsIntrigue:[.075,.71]},
    bisha:{hsSkills:[.558,.641],hsMeal:[.560,.824],hsIntrigue:[.073,.71]},
    xuanlu:{hsSkills:[.534,.683],hsMeal:[.532,.846],hsIntrigue:[.073,.71]},
    zhuwei:{hsSkills:[.515,.671],hsMeal:[.487,.856],hsIntrigue:[.073,.71]},
    zixiao:{hsSkills:[.51,.676],hsMeal:[.533,.850],hsIntrigue:[.038,.665]}
  };
  function projectProp(room,key,canvasWidth,viewWidth,viewHeight,ratio=1){
    if(['hsButterfly','hsScroll','hsDressing'].includes(key)){
      const plant=projectPlant(room,canvasWidth,viewHeight,ratio);
      if(!plant)return null;
      const center=plant.x+plant.width*.44;
      if(key==='hsScroll')return {x:center,y:plant.floor-plant.width*.88};
      if(key==='hsDressing'){
        const [x,y]=dressingPoints[room];
        return {x:canvasWidth*x,y:viewHeight-(canvasWidth/ratio)*(1-y)};
      }
      return {x:center+canvasWidth*.02,y:viewHeight-(canvasWidth/ratio)*.86};
    }
    const point=key==='hsRest'?(bedPoints[room]||bedPoints.suju):((furniture[room]||furniture.suju)[key]||layoutPoints[key]);
    if(!point)return null;
    const [x,y]=point,paintHeight=canvasWidth/ratio;
    const left=key==='hsRest'?Math.max(56,canvasWidth-viewWidth+56)
      :room==='zixiao'&&key==='hsIntrigue'?34:56; // 左桌旁仍预留完整签条的点按空间
    return {x:Math.min(canvasWidth-56,Math.max(canvasWidth*x,left)),y:viewHeight-paintHeight*(1-y)};
  }
  const projectBed=(room,w,vw,vh,r)=>projectProp(room,'hsRest',w,vw,vh,r);
  const panOffset=(left,delta,limit)=>Math.max(0,Math.min(left+delta,Math.max(0,limit)));
  let viewport,canvas,picture,plant,original,target='',loaded='',ready=false,revision=0,room='suju',ratio=1;
  const limit=()=>Math.max(0,viewport.scrollWidth-viewport.clientWidth);
  function scrollTo(left,animate){
    if(!viewport?.clientWidth)return;
    viewport.scrollTo({left,behavior:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
  }
  function nudge(dir){
    if(!ready)return;
    scrollTo(panOffset(viewport.scrollLeft,dir*viewport.clientWidth*.62,limit()),true);
  }
  function layoutPlant(){
    if(!plant)return;
    const p=ready&&projectPlant(room,canvas.clientWidth,viewport.clientHeight,ratio);
    plant.hidden=!p;
    picture.toggleAttribute('data-plant-ground-shadow',!!p);
    if(p){
      const src=plantArtFor(room);
      if(src&&plant.getAttribute('src')!==src)plant.setAttribute('src',src);
      plant.style.left=p.x+'px';
      plant.style.top=p.y+'px';
      plant.style.width=p.width+'px';
      picture.style.setProperty('--plant-ground-x',(p.x+p.width*.44)+'px');
      picture.style.setProperty('--plant-ground-y',p.floor+'px');
      picture.style.setProperty('--plant-ground-width',(p.width*.75)+'px');
    }
  }
  function setReady(on){
    ready=on;viewport.toggleAttribute('data-room-ready',on);
    layoutPlant();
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
    plant=document.getElementById('homeRoomPlant');
    // 浏览器完成宽度重排后，再把热区对到长景上的物件。
    if(typeof ResizeObserver==='function'){
      new ResizeObserver(()=>{layoutPlant();if(ready&&typeof UI!=='undefined')UI.layoutHotspots()}).observe(canvas);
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
    img.onerror=()=>{if(seq===revision){target='';setReady(false)}};
    img.src=url;
  }
  function main(){
    // 事发简报仍可使用另一个场景原图，不让住处横景覆盖它。
    init();if(!viewport)return;
    cancelGreeting();revision++;target='';scrollTo(0,false);setReady(false);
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
  return {plantArtFor,sync,main,art,panOffset,imageFor,projectPlant,hotspotAnchor,projectBed,projectProp,revealHotspot,resetView,greet,init};
})();
RoomPan.init();
