/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}.webp?v=68`:null;
  // 床榻锚点采用整卷画幅比例，而不是按首屏坐标裁切。
  const bedPoints={suju:[.79,.70],qingling:[.80,.70],bisha:[.80,.70],xuanlu:[.81,.71],zhuwei:[.80,.71],zixiao:[.80,.70]};
  function projectBed(id,canvasWidth,viewWidth,viewHeight,ratio=1){
    const [x,y]=bedPoints[id]||bedPoints.suju;
    const paintHeight=canvasWidth/ratio;
    return {
      x:Math.min(canvasWidth-56,Math.max(canvasWidth*x,canvasWidth-viewWidth+56)),
      y:viewHeight-paintHeight*(1-y)
    };
  }
  const panOffset=(left,delta,limit)=>Math.max(0,Math.min(left+delta,Math.max(0,limit)));
  let viewport,canvas,picture,original,prev,next,target='',loaded='',ready=false,revision=0,room='suju',ratio=1;
  const limit=()=>Math.max(0,viewport.scrollWidth-viewport.clientWidth);
  function syncControls(){
    if(!viewport)return;
    const max=limit();
    prev.disabled=!ready||viewport.scrollLeft<=1;
    next.disabled=!ready||viewport.scrollLeft>=max-1;
  }
  function scrollTo(left,animate){
    if(!viewport?.clientWidth)return;
    viewport.scrollTo({left,behavior:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
    if(!animate)syncControls();
  }
  function nudge(dir){
    if(!ready)return;
    scrollTo(panOffset(viewport.scrollLeft,dir*viewport.clientWidth*.62,limit()),true);
  }
  function setReady(on){
    ready=on;viewport.toggleAttribute('data-room-ready',on);syncControls();
    if(typeof UI!=='undefined')UI.layoutHotspots();
    if(on&&typeof Game!=='undefined'&&Game._tutorialTarget==='#hsRest'&&document.body.classList.contains('guide-active')){
      revealRest();Game._tutorialPosition(false,true);
    }
  }
  function init(){
    if(viewport)return;
    viewport=document.getElementById('homePan');if(!viewport)return;
    canvas=document.getElementById('homeRoomCanvas');
    original=canvas.querySelector('.homebg');
    picture=document.getElementById('homeRoomPanorama');
    prev=document.getElementById('homePanPrev');next=document.getElementById('homePanNext');
    viewport.addEventListener('scroll',syncControls,{passive:true});
    prev.addEventListener('click',()=>nudge(-1));next.addEventListener('click',()=>nudge(1));
    for(const node of [viewport,prev,next])node.addEventListener('keydown',e=>{
      if(!ready||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
      e.preventDefault();nudge(e.key==='ArrowLeft'?-1:1);
    });
    if(typeof ResizeObserver==='function')new ResizeObserver(syncControls).observe(viewport);
    syncControls();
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
  function restAnchor(){
    if(!ready||!viewport.clientWidth||!canvas.clientWidth)return null;
    return projectBed(room,canvas.clientWidth,viewport.clientWidth,viewport.clientHeight,ratio);
  }
  function revealRest(){
    const anchor=restAnchor();
    if(anchor)scrollTo(panOffset(0,anchor.x-viewport.clientWidth*.53,limit()),false);
  }
  function resetView(){scrollTo(0,false)}
  return {sync,main,art,panOffset,imageFor,restAnchor,projectBed,revealRest,resetView,init};
})();
RoomPan.init();
