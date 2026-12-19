/* 住处横景：在一张完整画布上移动，不分屏、不吸附。 */
const RoomPan=(()=>{
  const imageFor=id=>typeof id==='string'&&DECOR_ROOMS.some(r=>r.id===id)?`assets/rooms/panorama/${id}-meal-table.webp?v=141`:null;
  // 琴案、食盒、床榻均钉在画卷上，不跟着视口漂移。
  const bedPoints={suju:[.873,.677],qingling:[.879,.665],bisha:[.856,.644],xuanlu:[.863,.643],zhuwei:[.857,.644],zixiao:[.874,.651]};
  // 各住处的盆底分别锚在床旁墙脚。
  const plantPoints={
    suju:[.754,.706,.106],qingling:[.647,.666,.107],bisha:[.746,.683,.105],
    xuanlu:[.689,.666,.109],zhuwei:[.659,.663,.106],zixiao:[.682,.674,.109]
  };
  function projectPlant(room,w,h,ratio=1){
    const profile=Object.hasOwn(plantPoints,room)?plantPoints[room]:null;
    if(!profile)return null;
    const [atX,ground,scale]=profile;
    const width=w*scale,height=width*2;
    const floor=h-(w/ratio)*(1-ground),x=w*atX-width*.44,y=floor-height*.975;
    return {x,y,width,floor};
  }
  // 正式和试玩沿用 v141 横景，以靠床的隔扇各自落签，和出门热区分开。
  const dressingPoints={
    suju:[.628,.437],qingling:[.605,.443],bisha:[.597,.442],
    xuanlu:[.617,.443],zhuwei:[.622,.448],zixiao:[.626,.446]
  };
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
    const point=key==='hsDressing'?dressingPoints[room]||dressingPoints.suju:key==='hsRest'?(bedPoints[room]||bedPoints.suju):((furniture[room]||furniture.suju)[key]||layoutPoints[key]);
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
      plant.style.left=p.x+'px';
      plant.style.top=p.y+'px';
      plant.style.width=p.width+'px';
      picture.style.setProperty('--plant-ground-x',(p.x+p.width*.44)+'px');
      picture.style.setProperty('--plant-ground-y',p.floor+'px');
      picture.style.setProperty('--plant-ground-width',(p.width*.43)+'px');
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
    revision++;target='';scrollTo(0,false);setReady(false);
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
  return {sync,main,art,panOffset,imageFor,projectPlant,hotspotAnchor,projectBed,projectProp,revealHotspot,resetView,init};
})();
RoomPan.init();
