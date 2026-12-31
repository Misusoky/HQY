/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?assetURL(`assets/rooms/panorama/${id}-meal-table.webp`):null;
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
    const [x,y]=(viewHeight<=540&&shortLayoutPoints[key])||layoutPoints[key],paintWidth=viewHeight<=540?canvasWidth:Math.min(canvasWidth,viewHeight*ratio);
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
    // 减弱动效、慢解码、转屏时长景可能分几帧才定宽。只要玩家还没移动视点，就随画布再次居中。
    centerFrame=requestAnimationFrame(()=>{
      centerFrame=requestAnimationFrame(()=>{
        centerFrame=0;
        if(!centerPending||!ready||!viewport.clientWidth||!viewport.clientHeight)return;
        const middle=Math.max(0,(canvas.clientWidth-viewport.clientWidth)/2);
        if(Math.abs(viewport.scrollLeft-middle)>0.5)viewport.scrollLeft=middle;
      });
    });
  }
  function takeControl(){if(ready)centerPending=false}
  function nudge(dir){
    if(!ready)return;
    takeControl();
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
      const layout=new ResizeObserver(()=>{if(ready&&typeof UI!=='undefined')UI.layoutHotspots();centerNow()});
      layout.observe(canvas);layout.observe(viewport);
    }
    for(const evt of ['pointerdown','wheel','touchstart'])viewport.addEventListener(evt,takeControl,{passive:true});
    // Touch and trackpad use native horizontal scrolling; a mouse can drag the painting.
    let drag=null;
    viewport.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button'))return;
      takeControl();drag={id:e.pointerId,x:e.clientX,left:viewport.scrollLeft,moved:false};
    });
    viewport.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id||!e.buttons){drag=null;return}
      if(!drag.moved&&Math.abs(e.clientX-drag.x)<5)return;
      if(!drag.moved){drag.moved=true;viewport.setPointerCapture(e.pointerId)}
      e.preventDefault();viewport.scrollLeft=panOffset(drag.left,drag.x-e.clientX,limit());
    });
    for(const kind of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(kind,()=>{drag=null});
    viewport.addEventListener('keydown',e=>{
      if(!ready||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
      e.preventDefault();nudge(e.key==='ArrowLeft'?-1:1);
    });
  }
  function sync(id){
    init();if(!picture)return;
    const url=imageFor(id)||imageFor('suju');
    if(url===target)return; // 同一张图加载中也复用，避免重复刷新使旧回调失效、视点跳回左端。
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
    revision++;target='';centerPending=false;scrollTo(0,false);setReady(false);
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
    centerPending=false;
    const x=spot.offsetLeft,w=viewport.clientWidth;
    const force=['#hsIntrigue','#hsSkills','#hsMeal','#hsRest'].includes(selector);
    if(force||x<viewport.scrollLeft+52||x>viewport.scrollLeft+w-52){
      scrollTo(panOffset(0,x-w*.53,limit()),false);
    }
    return true;
  }
  function resetView(){init();if(!viewport)return;centerPending=true;centerNow()}
  return {sync,main,art,panOffset,imageFor,hotspotAnchor,projectBed,projectProp,revealHotspot,resetView,takeControl,init};
})();
RoomPan.init();
