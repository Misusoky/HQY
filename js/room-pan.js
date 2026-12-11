/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}-meal-table.webp?v=${id==='xuanlu'?83:id==='bisha'?74:76}`:null;
  // 琴案、食盒、床榻均钉在画卷上，不跟着视口漂移。
  const bedPoints={suju:[.84,.62],qingling:[.83,.65],bisha:[.82,.64],xuanlu:[.85,.65],zhuwei:[.82,.70],zixiao:[.81,.64]};
  const layoutPoints={hsButterfly:[.245,.43],hsCraft:[.22,.72],hsOut:[.375,.43],hsCourtyard:[.39,.55],hsAllowance:[.15,.61]};
  const furniture={
    suju:{hsSkills:[.53,.61],hsMeal:[0.418,0.799],hsIntrigue:[.105,.49]},
    qingling:{hsSkills:[.53,.62],hsMeal:[0.414,0.802],hsIntrigue:[.105,.49]},
    bisha:{hsSkills:[.55,.62],hsMeal:[.414,.792],hsIntrigue:[.11,.49]},
    xuanlu:{hsSkills:[.795,.778],hsMeal:[0.413,0.793],hsIntrigue:[.11,.50]},
    zhuwei:{hsSkills:[.51,.63],hsMeal:[0.404,0.802],hsIntrigue:[.10,.49]},
    zixiao:{hsSkills:[.52,.65],hsMeal:[.414,.800],hsIntrigue:[.11,.49]}
  };
  function projectProp(room,key,canvasWidth,viewWidth,viewHeight,ratio=1){
    const point=key==='hsRest'?(bedPoints[room]||bedPoints.suju):((furniture[room]||furniture.suju)[key]||layoutPoints[key]);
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
    revision++;scrollTo(0,false);setReady(false);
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
  function resetView(){scrollTo(0,false)}
  return {sync,main,art,panOffset,imageFor,hotspotAnchor,projectBed,projectProp,revealHotspot,resetView,init};
})();
RoomPan.init();
