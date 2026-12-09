/* 住处横景：原画与扩展画各占一屏，用浏览器原生横向滚动。 */
const RoomPan=(()=>{
  const pageFor=(left,width)=>width>0&&left>=width*.5?1:0;
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/annex/${id}.webp`:null;
  let viewport,original,annex,arrow,label,position,hotspots,active=0,width=0;
  function update(){
    if(!viewport?.clientWidth)return;
    active=pageFor(viewport.scrollLeft,viewport.clientWidth);
    if(active&&hotspots.contains(document.activeElement))arrow.focus({preventScroll:true});
    hotspots.inert=!!active;
    viewport.dataset.roomPage=String(active);
    arrow.classList.toggle('back',!!active);
    arrow.setAttribute('aria-label',active?'返回住处主景':'往里看住处侧景');
    label.textContent=active?'返回':'往里';
    position.textContent=active?'住处侧景，第二屏':'住处主景，第一屏';
  }
  function go(page,animate=true){
    if(!viewport?.clientWidth)return;
    viewport.scrollTo({left:viewport.clientWidth*page,behavior:animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
    if(!animate)update();
  }
  function init(){
    if(viewport)return;
    viewport=document.getElementById('homePan');if(!viewport)return;
    original=document.getElementById('homeRoomMain');
    annex=document.getElementById('homeRoomAnnexArt');
    arrow=document.getElementById('homePanButton');
    label=document.getElementById('homePanLabel');
    position=document.getElementById('homePanPosition');
    hotspots=document.getElementById('hotspots');
    viewport.addEventListener('scroll',update,{passive:true});
    arrow.addEventListener('click',()=>go(1-active));
    for(const node of [viewport,arrow])node.addEventListener('keydown',e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();go(e.key==='ArrowLeft'?0:1);
    });
    if(typeof ResizeObserver==='function')new ResizeObserver(()=>{
      const next=viewport.clientWidth;
      if(next&&next!==width){width=next;go(active,false)}
    }).observe(viewport);
    update();
  }
  function sync(id){
    init();if(!annex)return;
    const url=imageFor(id)||imageFor('suju');
    if(annex.dataset.roomImage!==url){
      annex.dataset.roomImage=url;annex.style.backgroundImage=`url("${url}")`;
    }
    go(0,false);
  }
  function main(){init();if(viewport)go(0,false)}
  function art(){
    if(!viewport)return null;
    return pageFor(viewport.scrollLeft,viewport.clientWidth)?annex:original?.querySelector('.homebg');
  }
  return {init,sync,main,art,pageFor,imageFor};
})();
RoomPan.init();
