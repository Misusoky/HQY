/* 衣装点确认后保存，梳妆与退回饰品单独结算。衣片使用同一张 1024 × 1536 画布。 */
const Fitting=(()=>{
  const labels={top:'上装',skirt:'下装',full:'全身'};
  const groups=Object.fromEntries(Object.keys(labels).map(part=>[part,Object.fromEntries(Wardrobe.catalog.filter(g=>g.part===part).map(g=>[g.id,g.name]))]));
  const {heads,labels:headLabels,headId}=Dressing;
  const makeupUrl=id=>'assets/appearance/makeup-'+id+'.svg';
  const headPart=key=>Object.hasOwn(heads,key);
  const internal=location.hostname==='dev.hongqiangyin-preview.pages.dev';
  const url=id=>'assets/appearance/'+id+'.webp'+(id.startsWith('portraits/')?'?v=260':id==='fuqu-skirt'?'?v=178':'');
  const panel=document.getElementById('fitting');
  const find=sel=>panel.querySelector(sel);
  let owner,worn,draft,part,inspected=null,swatchObserver=null;
  let ornaments=[],selected=null,maid=null,pending=null,dressNote='';
  function canWear(s,id){
    return Wardrobe.byId.has(id)&&(internal||Wardrobe.owned(s).has(id));
  }
  function equipped(s){
    const saved=s?.dressLayers||{};
    const valid=(key,fallback)=>typeof saved[key]==='string'&&Object.hasOwn(groups[key],saved[key])?saved[key]:fallback;
    const layers={top:valid('top','haitang'),skirt:valid('skirt','brocade'),full:valid('full',null)};
    if(internal)for(const key of Object.keys(heads))layers[key]=headId(key,saved[key]);
    return layers;
  }
  function open(item=null){
    if(!state||panel.open)return;
    owner=state;stageKey='';zoom=0;view.hidden=true;
    worn=equipped(state);
    draft={...worn};
    if(internal&&item&&state.inventory?.includes(item)&&dressingAllowed(item)){
      const free=Object.keys(heads).filter(key=>!Dressing.active(state,key));
      tab(free.find(key=>!alreadyWorn(item,key))||free[0]||'hair');
      selectOrnament(ornaments.indexOf(item));
    }else tab(worn.full?'full':'top');
    panel.showModal();
    resize();
    reveal();
    const modal=find('.restmodal');
    modal.getBoundingClientRect();
    modal.classList.add('on');
  }
  function close(){
    pending?.abort();pending=null;selected=maid=null;ornaments=[];
    owner=null;shown=null;stageRequest++;sources.clear();
    cancelAnimationFrame(flight);flight=0;
    stopMotion();
    swatchObserver?.disconnect();
    const modal=find('.restmodal');
    modal.classList.remove('on');
    Promise.allSettled(modal.getAnimations().map(a=>a.finished)).then(()=>panel.close());
  }
  const stage=find('.fit-stage'),view=stage.querySelector('canvas'),ctx=view.getContext('2d');
  const art=document.createElement('canvas');
  art.width=1024;art.height=1536;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let zoom=0,flight=0,motion=0,bodyScale=0,nearScale=0,headTop=0;
  // 只合成一次原稿。全身、近景、过渡都直接从原稿取景，避免放大缩小过的预览。
  function draw(){
    if(!shown||!ctx)return;
    const w=view.width,h=view.height;
    const scale=bodyScale+(nearScale-bodyScale)*zoom;
    const x=w*.5-512*scale-6*nearScale*zoom;
    const y=(h*.5-768*bodyScale)*(1-zoom)+headTop*zoom;
    ctx.clearRect(0,0,w,h);
    ctx.imageSmoothingQuality=flight?'low':'high';
    FitPortraits.draw(ctx,shown.head,x,y,scale);
    ctx.drawImage(art,x,y,1024*scale,1536*scale);
  }
  function frameHead(animate=false){
    cancelAnimationFrame(flight);flight=0;
    const target=headPart(part)?1:0;
    if(zoom!==target)stopMotion();
    if(!animate||reduced.matches||!shown||zoom===target){
      zoom=target;draw();return;
    }
    const start=performance.now(),from=zoom;
    const step=now=>{
      const t=Math.min(1,Math.max(0,(now-start)/420));
      zoom=from+(target-from)*(1-(1-t)**3);
      flight=t<1?requestAnimationFrame(step):0;
      draw();
    };
    flight=requestAnimationFrame(step);
  }
  function resize(){
    if(!owner||!panel.open)return;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    // 控制高分屏上的常驻画布开销，横竖屏切换时按新尺寸重新取景。
    const ratio=Math.min(window.devicePixelRatio||1,3,Math.sqrt(2500000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(bodyScale&&view.width===width&&view.height===height)return;
    stopMotion();
    // 留出内框和鞋尖的距离。叠云髻从原稿第 31 行开始，横屏也不能顶到上框。
    const inset=Math.min(12,h*.06)*ratio;
    bodyScale=Math.min(width*1.1/1024,(height-2*inset)/1536);
    nearScale=Math.min(width/268,height/360,3);
    headTop=Math.max(height*.395-190*nearScale,inset-30*nearScale);
    view.width=width;view.height=height;
    frameHead();
  }
  if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize',resize);
  reduced.addEventListener?.('change',event=>{
    if(event.matches&&owner){stopMotion();frameHead()}
  });
  // 按原图复用解码结果，不为每一种发妆组合常驻一张高清画布。
  const sources=new Map();
  function loadImage(src){
    if(!src)return Promise.resolve(null);
    const image=new Image();
    image.src=src;
    return image.decode().then(()=>image);
  }
  function source(src){
    if(!sources.has(src)){
      const ready=loadImage(src);
      sources.set(src,ready);
      ready.catch(()=>{if(sources.get(src)===ready)sources.delete(src)});
    }
    return sources.get(src);
  }
  function face(hair,makeup,load=source){
    const style=hair&&load(url(FitPortraits.has(hair)?'portraits/'+FitPortraits.hairSource(hair):'hair-'+hair));
    const color=makeup&&!FitPortraits.has(makeup)?'original':makeup;
    const base=color&&load(url('portraits/'+color));
    const overlay=color!==makeup?load(makeupUrl(makeup)):null;
    return Promise.all([load(url('portrait')),style,base,overlay])
      .then(([portrait,locks,skin,tint])=>({portrait,makeHead:()=>FitSeams.headLayer(portrait,locks,hair,skin,color,tint)}));
  }
  // 以双眼中点 (518,195) 定取景框。保留发顶、耳坠与领缘，不截取受屏幕尺寸影响的预览。
  function snapshot(head,clothes){
    const c=document.createElement('canvas');
    c.width=c.height=384;
    const g=c.getContext('2d'),scale=c.width/360,x=c.width/2-518*scale,y=c.height*.496-195*scale;
    g.fillStyle='#ecdbc7';g.fillRect(0,0,c.width,c.height);
    g.imageSmoothingQuality='high';
    FitPortraits.draw(g,head,x,y,scale);
    g.drawImage(clothes,0,0,1024,400,x,y,1024*scale,400*scale);
    return c;
  }
  async function savedSnapshot({hair,makeup,top,full}){
    // 读档只合成取景范围内的衣领，裙装与手势均在框外。用完释放原图。
    const id=full||top,clothes=document.createElement('canvas');
    clothes.width=1024;clothes.height=400;
    const [{portrait,makeHead},upper]=await Promise.all([face(hair,makeup,loadImage),loadImage(url(id))]);
    if(!FitSeams.paint(clothes,{portrait,head:null,top:upper,id,collarOnly:true}))throw Error('无法合成头像');
    return snapshot(makeHead(),clothes);
  }
  const avatarKey=layers=>[layers.hair,layers.makeup,layers.full||layers.top].join('|');
  let current=null,initial=null;
  function displayAvatar(el){
    const creator=el.hasAttribute('data-creator'),layers=equipped(creator?null:state),key=avatarKey(layers);
    let cache=creator?initial:current;
    if(cache?.key!==key){
      cache={key,ready:savedSnapshot(layers)};
      if(creator)initial=cache;else current=cache;
    }
    el.replaceChildren();
    cache.ready.then(image=>{
      if(!el.isConnected||cache!==(creator?initial:current))return;
      const c=document.createElement('canvas');
      c.width=image.width;c.height=image.height;
      c.getContext('2d').drawImage(image,0,0);
      el.replaceChildren(c);
    }).catch(()=>{
      if(cache===current)current=null;
      if(cache===initial)initial=null;
      if(el.isConnected&&!el.firstChild)el.textContent=(creator?'':state?.protagonist?.name?.[0])||'我';
    });
  }
  customElements.define('hqy-avatar',class extends HTMLElement{
    connectedCallback(){displayAvatar(this)}
  });
  function refreshAvatars(){
    document.querySelectorAll('hqy-avatar:not([data-creator])').forEach(displayAvatar);
  }
  window.addEventListener('online',()=>document.querySelectorAll('hqy-avatar').forEach(displayAvatar));
  function thumbnail(el,key,head){
    const thumb=document.createElement('canvas');
    thumb.width=260;thumb.height=260;
    const g=thumb.getContext('2d'),scale=key==='makeup'?1.65:1;
    g.imageSmoothingQuality='high';
    FitPortraits.draw(g,head,130-518*scale,260-277*scale,scale);
    el.replaceChildren(thumb);
  }
  function alreadyWorn(item,key){
    return Dressing.match(item)?.[key]===worn[key];
  }
  function ornamentNote(it){
    const name=Dressing.hint(it,part);
    if(!name)return it.note||it.description||it.src||'饰品';
    if(alreadyWorn(it,part))return '已是'+name;
    const source=it.src==='市集'?(it.note?.match(/^[东西]市/)?.[0]||'宫市'):
      it.note==='飞花令诗会彩头'?'诗会':it.src||it.note;
    return source?name+' · '+source:name;
  }
  function showOrnaments(message='',prepared=null){
    const list=find('#fitItems'),entry=Dressing.active(owner,part);
    selected=null;dressNote=message;
    ornaments=entry?[]:(owner.inventory||[]).filter(dressingAllowed);
    maid=ornaments.length?wlPick(activePersonalMaids(owner)):null;
    list.classList.toggle('fit-single',!ornaments.length);
    if(entry){
      const label=headLabels[entry.part],name=heads[entry.part][worn[entry.part]];
      list.innerHTML=`<div class="fit-result"><span class="fit-head-swatch" aria-hidden="true"></span>
        <div><b>${label} · ${name}</b><span>${esc(entry.item.name)} × 1</span></div></div>`;
    }else{
      list.innerHTML=ornaments.map((it,i)=>
        `<button data-ornament="${i}" title="${escAttr(it.note||it.src||it.name)}" onclick="Fitting.selectOrnament(${i})"><span>${esc(it.name)}</span>
          <small>${esc(ornamentNote(it))}</small><b>×${Number(it.count)}</b></button>`
      ).join('')||'<p class="fit-empty">行囊中暂无可用饰品</p>';
    }
    list.scrollTo(0,0);
    render(prepared);
  }
  function updateDressing(){
    const entry=Dressing.active(owner,part),ask=find('#fitAsk');
    const busy=!!pending;
    find('#fitState').textContent=busy?'梳妆中':entry?'已梳妆':'行囊饰品';
    ask.hidden=busy||!!entry;
    ask.disabled=!selected||!maid||busy||shown?.key!==stageKey;
    ask.textContent=maid?'请'+(maid.n.name||maid.id)+'梳妆':'请侍女梳妆';
    find('#fitCancel').hidden=!ask.hidden;
    const empty=!ornaments.length?'行囊 · 饰物':!maid?'暂无贴身侍女':'选一件饰品';
    find('#fitDressNote').textContent=dressNote||(entry?entry.maid+'为你梳妆':busy?
      (maid.n.name||maid.id)+'正在梳妆…':selected?selected.name+' × 1':empty);
    panel.querySelectorAll('[data-ornament]').forEach(btn=>{
      btn.disabled=busy||!maid||alreadyWorn(ornaments[btn.dataset.ornament],part);
      btn.setAttribute('aria-pressed',ornaments[btn.dataset.ornament]===selected);
    });
    const swatch=find('.fit-head-swatch');
    if(entry&&swatch&&!swatch.firstChild&&shown?.key===stageKey)thumbnail(swatch,entry.part,shown.head);
  }
  function canDress(){
    return internal&&owner&&owner===state&&headPart(part)&&!pending&&!Dressing.active(owner,part);
  }
  function selectOrnament(i){
    if(!canDress()||!maid||!ornaments[i])return;
    if(alreadyWorn(ornaments[i],part))return;
    selected=ornaments[i];dressNote='';
    updateDressing();reveal();
  }
  function afterDressing(message,prepared){
    // 尚未确认的衣裙只留在试穿区，头像按本档已确认的衣领先行更新。
    worn=equipped(owner);
    draft.hair=worn.hair;draft.makeup=worn.makeup;
    syncActionState();
    refreshAvatars();
    showOrnaments(message,prepared);
  }
  async function dress(){
    if(!canDress()||!selected||!maid||shown?.key!==stageKey)return;
    const s=owner,epoch=runEpoch,turn=s.turn,item=selected,key=part,who=maid;
    const ready=()=>s.inventory?.includes(item)&&dressingAllowed(item)&&
      activePersonalMaids(s).some(row=>row.id===who.id);
    if(!ready())return showOrnaments('饰品或差事已变动');
    const controller=pending=new AbortController();
    const live=()=>controller===pending&&s===owner&&s===state&&turn===s.turn&&epoch===runEpoch;
    dressNote='';updateState();
    let loading=false;
    try{
      const id=await requestDressing(who.n.name||who.id,headLabels[key],item,
        Dressing.choices(key,worn[key],item),controller.signal);
      if(!live())return;
      // 新妆必须能在当前立绘上画出，加载失败时不借物、不换像。
      loading=true;
      const next={...worn,[key]:id};
      const layer=await face(next.hair,next.makeup);
      if(!live())return;
      const prepared=layer.makeHead();
      if(!ready())return showOrnaments('饰品或差事已变动');
      if(!Dressing.wear(s,key,id,item,who.id,persistCurrent)){
        dressNote='保存失败，未更换';return;
      }
      pending=null;
      afterDressing('',prepared);
    }catch(err){
      if(!live())return;
      dressNote=err.noKey?'请先设置 API':err.invalidJson?'款式不符，请重试':
        err.timeout?'请求超时，请重试':loading?'立绘未载入，请重试':'梳妆失败，请重试';
    }finally{
      if(pending===controller){
        pending=null;
        if(s!==state)close();
        else updateState();
      }
    }
  }
  function cancelDressing(){
    if(!owner||owner!==state||!headPart(part))return;
    if(pending){
      pending.abort();pending=null;dressNote='已取消梳妆';updateState();return;
    }
    const entry=Dressing.active(owner,part);
    if(!entry)return;
    if(!Dressing.cancel(owner,part,persistCurrent)){
      dressNote='保存失败，未取消';updateState();return;
    }
    afterDressing(entry.item.name+'已归还');
  }
  function tab(key){
    if(!owner||pending||(!Object.hasOwn(groups,key)&&!(internal&&headPart(key))))return;
    const keep=selected;
    inspected=null;
    selected=maid=null;ornaments=[];dressNote='';
    const refocus=headPart(part)!==headPart(key);
    part=key;
    if(refocus)frameHead(true);
    panel.querySelectorAll('nav button').forEach((btn,i)=>btn.setAttribute('aria-pressed',[...Object.keys(groups),...Object.keys(heads)][i]===key));
    find('#fitClothes').hidden=headPart(key);
    find('#fitDressing').hidden=!headPart(key);
    const list=find('#fitItems');
    list.setAttribute('aria-label',labels[key]||headLabels[key]+' · 行囊饰品');
    list.classList.remove('fit-single');
    swatchObserver?.disconnect();
    if(headPart(key)){
      showOrnaments();
      if(keep)selectOrnament(ornaments.indexOf(keep));
      return;
    }
    list.innerHTML=Object.entries(groups[key]).filter(([id])=>canWear(owner,id)).map(([id,name])=>
      `<button data-id="${id}" onclick="Fitting.choose(this.dataset.id)" aria-describedby="fit-info-${id}"><span class="fit-swatch ${key}" data-garment="${id}"></span>${name}<small></small><span class="fit-info" id="fit-info-${id}" hidden></span></button>`).join('')||'<p class="fit-empty">尚无已获得的服饰</p>';
    list.scrollTo(0,0);
    const swatches=list.querySelectorAll('.fit-swatch');
    const paint=swatch=>{
      if(!owner||!swatch.isConnected)return;
      swatch.style.backgroundImage=`url('${url(swatch.dataset.garment)}')`;
    };
    if(typeof IntersectionObserver==='function'){
      swatchObserver=new IntersectionObserver((entries,observer)=>{
        for(const entry of entries)if(entry.isIntersecting){
          paint(entry.target);observer.unobserve(entry.target);
        }
      },{root:list,rootMargin:'48px'});
      swatches.forEach(swatch=>swatchObserver.observe(swatch));
    }else swatches.forEach(paint);
    render();
    reveal();
  }
  function reveal(){
    if(panel.open)find('#fitItems [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  let stageKey='',shown=null,stageRequest=0;
  function stopMotion(){
    cancelAnimationFrame(motion);motion=0;
  }
  // 圆点从肩线往下扩散。只更新圆内的像素，头部不会切到低清临时画布。
  function dissolve(){
    const w=view.width,h=view.height,scale=bodyScale;
    const start=h*.5-(768-277)*scale,spacing=Math.max(6,Math.round(scale*16)),dots=[];
    const left=Math.max(0,w*.5-512*scale),end=h*.5+768*scale;
    for(let row=0,y=start;y<end+spacing;y+=spacing,row++){
      for(let col=0,x=left+(row%2)*spacing/2;x<w-left+spacing;x+=spacing,col++){
        const variation=((row*29+col*17)%11)/10;
        dots.push([x,y, .55*(y-start)/(end-start)+.08*variation]);
      }
    }
    const started=performance.now();
    const step=now=>{
      const t=(now-started)/380;
      if(t>=1||reduced.matches){motion=0;draw();return}
      ctx.save();
      ctx.beginPath();
      for(const [x,y,delay] of dots){
        const p=Math.min(1,(t-delay)/.35);
        if(p<=0)continue;
        const r=spacing*.82*p*p*(3-2*p);
        ctx.moveTo(x+r,y);
        ctx.arc(x,y,r,0,Math.PI*2);
      }
      ctx.clip();
      draw();
      ctx.restore();
      motion=requestAnimationFrame(step);
    };
    motion=requestAnimationFrame(step);
  }
  function preview(prepared){
    const {top,skirt,full,hair,makeup}=draft;
    const body=full||top+'|'+skirt;
    const key=[body,hair,makeup].join('|');
    if(key===stageKey)return;
    stageKey=key;
    const token=++stageRequest;
    if(motion){stopMotion();draw()}
    if(key===shown?.key)return;
    const sameBody=shown?.body===body;
    const sameHead=shown&&shown.hair===hair&&shown.makeup===makeup;
    const reference=!sameBody&&source(url(FitPose.source));
    const blouse=!sameBody&&!full&&(top===FitPose.source?reference:loadImage(url(top)));
    Promise.all([face(hair,makeup),loadImage(!sameBody&&url(full||skirt)),blouse,reference])
      .then(([{portrait,makeHead},bottom,upper,hands])=>{
        if(!owner||token!==stageRequest)return;
        const head=sameHead?shown.head:prepared||makeHead();
        if(!sameBody&&(!ctx||!FitSeams.paint(art,{portrait,hands,head:null,top:upper,skirtId:skirt,skirt:full?null:bottom,
          full:full?bottom:null,id:full||top})))throw Error('无法合成立绘');
        shown={key,body,hair,makeup,head};
        view.hidden=false;
        if(sameHead&&!zoom&&!flight&&!headPart(part)&&!reduced.matches)dissolve();
        else draw();
        updateState();
      }).catch(()=>{
        if(!owner||token!==stageRequest)return;
        stageKey='';
        find('#fitState').textContent='预览失败';
      });
  }
  function updateState(){
    panel.querySelectorAll('nav button').forEach(btn=>{
      const key=btn.dataset.fitHead;
      btn.disabled=!!pending||!!key&&!internal;
      if(key&&internal){
        const small=btn.querySelector('small')||btn.appendChild(document.createElement('small'));
        small.textContent=heads[key][draft[key]];
      }
    });
    if(headPart(part))return updateDressing();
    const changed=Object.keys(groups).some(key=>draft[key]!==worn[key]);
    find('#fitState').textContent=changed?'试穿中':'已穿着';
    find('#fitClothes button').disabled=!changed;
    find('#fitClothes .btn-paper').disabled=!changed||shown?.key!==stageKey;
  }
  function render(prepared){
    stage.setAttribute('aria-label',[groups.full[draft.full]||groups.top[draft.top]+'、'+groups.skirt[draft.skirt],
      heads.hair[draft.hair],heads.makeup[draft.makeup]].filter(Boolean).join('、'));
    preview(prepared);
    updateState();
    if(headPart(part))return;
    panel.querySelectorAll('#fitItems button').forEach(btn=>{
      const id=btn.dataset.id, selected=id===draft[part]&&(!draft.full||part==='full');
      btn.setAttribute('aria-pressed',selected);
      const g=Wardrobe.byId.get(id);
      const show=id===inspected, info=btn.querySelector('.fit-info');
      btn.classList.toggle('fit-inspecting',show);
      btn.querySelector('small').textContent=id===worn[part]&&(part==='full'||!worn.full)?'已穿着':selected?'试穿中':'';
      info.hidden=!show;
      if(show)info.innerHTML=`<span class="fit-tags"><b>${g.color}</b><b>${g.style}</b></span><span>${g.description}</span><span class="fit-hint">再点试穿</span>`;
    });
  }
  function confirm(){
    if(!owner||owner!==state)return close();
    if(headPart(part)||pending||shown?.key!==stageKey)return;
    const previous=state.dressLayers, previousOwned=state.wardrobeOwned, permitted=Wardrobe.owned(state);
    const garments=Object.keys(groups).map(key=>draft[key]);
    if(garments.some(id=>id&&!canWear(state,id)))return;
    state.wardrobeOwned=[...permitted];
    state.dressLayers={...previous,...draft};
    if(!persistCurrent()){
      state.dressLayers=previous;
      if(previousOwned===undefined)delete state.wardrobeOwned;else state.wardrobeOwned=previousOwned;
      return;
    }
    syncActionState();
    if(safePoint?.state?.turn===state.turn){
      const savedOwned=Wardrobe.owned(safePoint.state);
      if(garments.every(id=>!id||savedOwned.has(id))){
        safePoint.state.wardrobeOwned=[...savedOwned];
        // 回退必须同时恢复旬首的妆发与行囊。这里只同步穿戴，不把后来借用的首饰带回去。
        safePoint.state.dressLayers={...safePoint.state.dressLayers,top:draft.top,skirt:draft.skirt,full:draft.full};
      }
    }
    current={key:avatarKey(draft),ready:Promise.resolve(snapshot(shown.head,art))};
    refreshAvatars();
    close();
    toast('已换装');
  }
  return {open,close,confirm,tab,refreshAvatars,dressingEnabled:internal,selectOrnament,dress,cancelDressing,choose(id){
      if(!owner||owner!==state||headPart(part)||pending)return;
      if(!Object.hasOwn(groups[part],id)||!canWear(owner,id))return;
      if(inspected!==id){inspected=id;render();return}
      if(part!=='full')draft.full=null;
      draft[part]=id;inspected=null;render();
    },
    reset(){if(!owner||pending||headPart(part))return;draft={...worn};tab(worn.full?'full':part==='full'?'top':part)}};
})();
