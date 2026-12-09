/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}.webp`:null;
  const panOffset=(left,delta,limit)=>Math.max(0,Math.min(left+delta,Math.max(0,limit)));
  let viewport,canvas,picture,original,prev,next,target='',loaded='',ready=false,revision=0;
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
    target=url;const seq=++revision;
    if(url===loaded){setReady(true);return}
    scrollTo(0,false);setReady(false);
    const img=new Image();
    img.onload=()=>{
      if(seq!==revision)return;
      picture.style.backgroundImage=`url("${url}")`;
      canvas.style.setProperty('--home-picture-ratio',img.naturalWidth/img.naturalHeight);
      loaded=url;setReady(true);scrollTo(0,false);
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
  return {sync,main,art,panOffset,imageFor,init};
})();
RoomPan.init();
