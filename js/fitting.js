/* 衣装和发妆共用试穿草稿。立绘、头像只在确认后写入当前搭配。 */
const Fitting=(()=>{
  const labels={top:'上装',skirt:'下装',full:'全身'};
  const groups=Object.fromEntries(Object.keys(labels).map(part=>[part,Object.fromEntries([...Wardrobe.byId.values()].filter(g=>g.part===part).map(g=>[g.id,g.name]))]));
  const artId=id=>typeof XhsAtlas!=='undefined'&&XhsAtlas.artId?XhsAtlas.artId(id):id;
  const {heads,labels:headLabels,headId}=Dressing;
  const headPart=key=>Object.hasOwn(heads,key);
  const internal=location.hostname==='dev.hongqiangyin-preview.pages.dev';
  const url=id=>'assets/appearance/'+id+'.webp'+(id.startsWith('portraits/')?'?v=260':id==='fuqu-skirt'?'?v=178':id==='wardrobe-001'?'?v=386':id==='wardrobe-003'?'?v=385':'');
  const panel=document.getElementById('fitting');
  const find=sel=>panel.querySelector(sel);
  // iPhone 主屏幕版的系统栏跟随当前可见的页顶，游戏信息栏本身保留原配色。
  const theme=document.querySelector('meta[name="theme-color"]'),defaultColor=theme.content;
  const root=document.documentElement,iosHome=root.classList.contains('ios-home');
  const gameBar=document.getElementById('globalbar');
  function syncTop(){
    const token=panel.open?'--paper':iosHome&&gameBar.classList.contains('on')?'--chrome':null;
    const color=token?getComputedStyle(root).getPropertyValue(token).trim():defaultColor;
    if(theme.content!==color)theme.content=color;
  }
  if(iosHome){
    syncTop();
    const watcher=new MutationObserver(syncTop);
    watcher.observe(root,{attributes:true,attributeFilter:['data-theme']});
    watcher.observe(gameBar,{attributes:true,attributeFilter:['class']});
  }
  panel.addEventListener('close',syncTop);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',syncTop);
  let owner,worn,draft,part,inspected=null,swatchObserver=null;
  let selectedPiece=null,accessory=null,maid=null,pending=null,suggestionNote='';
  function canWear(s,id){
    if(Object.hasOwn(Wardrobe.dyes,id))return Wardrobe.unlocked(id);
    return Wardrobe.byId.has(id)&&((internal&&Wardrobe.isNew(id))||Wardrobe.owned(s).has(id));
  }
  function headAllowed(s,key,id){
    if(!Object.hasOwn(heads[key]||{},id)||key==='hair'&&!Dressing.available(s,id))return false;
    return internal||key==='hair'&&(id==='original'||Dressing.exclusive.has(id)||s?.dressLayers?.hair===id);
  }
  function headTabAllowed(s,key){
    return internal||key==='hair'&&!!s?.inventory?.some(it=>rankGiftOf(it)&&fittingItemAllowed(it,s));
  }
  function equipped(s){
    const saved=s?.dressLayers||{};
    const layers=Wardrobe.layers(s);
    for(const key of Object.keys(heads))if(internal||Object.hasOwn(heads[key],saved[key]))layers[key]=headId(key,saved[key]);
    if(layers.hair&&!Dressing.available(s,layers.hair))layers.hair='original';
    return layers;
  }
  function open(item=null){
    if(!state||panel.open)return;
    owner=state;stageKey='';part=null;zoom=0;view.hidden=true;
    worn=equipped(state);
    draft={...worn};
    selectedPiece=owner.dressLayers?.hairPiece||null;
    accessory=fittingItemAllowed(item,owner)?item:null;
    // 只有品阶专属首饰直接试梳固定发式，不调选款接口，也不覆盖妆面。
    const fixed=rankGiftOf(accessory);
    if(fixed){draft.hair=fixed.hair;selectedPiece=null;accessory=null}
    maid=accessory?wlPick(activePersonalMaids(owner)):null;
    if(fixed||accessory)tab(fixed?'hair':Dressing.partOf(accessory));
    else tab(worn.full?'full':'top');
    panel.showModal();
    syncTop();
    resize();
    if(accessory)find('#fitItems').scrollTo(0,0);
    else reveal();
    const modal=find('.restmodal');
    modal.getBoundingClientRect();
    modal.classList.add('on');
  }
  function close(){
    stopDressing();accessory=maid=null;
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
    // 绯霞斜披衣的领内无手位变形。近景直接取二倍图，避开颈缝与透明外缘。
    if(shown.detail&&scale>1&&zoom){
      ctx.drawImage(shown.detail,832,640,400,420,x+416*scale,y+320*scale,200*scale,210*scale);
    }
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
    // 留出内框和鞋尖的距离，横屏时高髻也不能顶到上框。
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
      // 滑过整排发妆也只保留最近用过的几张全尺寸原画。
      if(sources.size>=8)sources.delete(sources.keys().next().value);
      sources.set(src,ready);
      ready.catch(()=>{if(sources.get(src)===ready)sources.delete(src)});
    }else{
      const ready=sources.get(src);
      sources.delete(src);sources.set(src,ready);
    }
    return sources.get(src);
  }
  function face(hair,makeup,load=source){
    if(Dressing.exclusive.has(hair))makeup=headId('makeup',makeup);
    const sourceId=hair&&FitPortraits.hairSource(hair);
    const style=sourceId&&load(url('portraits/'+sourceId));
    const base=makeup===sourceId?style:makeup&&load(url('portraits/'+makeup));
    if(Dressing.exclusive.has(hair)){
      const original=makeup==='original'?base:load(url('portraits/original'));
      return Promise.all([load(url('portrait')),style,base,original]).then(([portrait,locks,skin,source])=>({
        portrait,makeHead:()=>FitPortraits.compose(FitPortraits.crowned(locks,source),FitPortraits.project(makeup,skin))
      }));
    }
    return Promise.all([load(url('portrait')),style,base])
      .then(([portrait,locks,skin])=>({portrait,makeHead:()=>FitSeams.headLayer(portrait,locks,hair,skin,makeup)}));
  }
  // 以双眼中点 (518,195) 定取景框。优先让小头像里的五官清楚，不截取受屏幕尺寸影响的预览。
  function snapshot(head,clothes){
    const c=document.createElement('canvas');
    c.width=c.height=384;
    const g=c.getContext('2d'),scale=c.width/330,x=c.width/2-518*scale,y=c.height*.496-195*scale;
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
    if(!FitSeams.paint(clothes,{portrait,head:null,top:upper,id:artId(id),collarOnly:true}))throw Error('无法合成头像');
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
    const g=thumb.getContext('2d'),scale=key==='makeup'?2:.95;
    g.imageSmoothingQuality='high';
    FitPortraits.draw(g,head,130-518*scale,key==='makeup'?110-195*scale:254-277*scale,scale);
    el.replaceChildren(thumb);
  }
  // 只有从行囊带入饰品，才提供可选的侍女搭配。手选、切页和退出都优先于迟到的答复。
  function stopDressing(){
    pending?.abort();
    pending=null;suggestionNote='';
  }
  function updateSuggestion(){
    const ask=find('#fitAsk');
    if(!ask)return;
    ask.disabled=!pending&&!maid;
    ask.querySelector('span').textContent=pending?'取消梳妆':maid?'请'+(maid.n.name||maid.id)+'梳妆':'暂无贴身侍女';
    ask.querySelector('small').textContent=suggestionNote||accessory.name;
  }
  async function dress(){
    if(pending){stopDressing();updateState();return}
    if(!internal||!owner||owner!==state||!headPart(part)||!accessory||!maid)return;
    const s=owner,key=part,epoch=runEpoch,turn=s.turn,item=accessory,who=maid;
    const original=[item.name,item.pieceId,who.n.name,who.n.realName];
    const ready=()=>s.inventory?.includes(item)&&dressingAllowed(item,key,s)&&
      item.name===original[0]&&item.pieceId===original[1]&&activePersonalMaids(s).some(r=>
        r.id===who.id&&r.n===who.n&&r.sv===who.sv&&r.n.name===original[2]&&r.n.realName===original[3]);
    if(!ready()){suggestionNote='饰品或差事已变动';updateSuggestion();return}
    const choices=Dressing.choices(key,draft[key],item);
    if(!choices.length)return;
    const controller=pending=new AbortController(),ink={};
    suggestionNote='';
    const live=()=>controller===pending&&s===owner&&s===state&&turn===s.turn&&epoch===runEpoch;
    updateState();
    try{
      const id=await requestDressing(who.n.name||who.id,headLabels[key],item,choices,controller.signal,ink);
      if(!live())return;
      if(!ready()){suggestionNote='饰品或差事已变动';return}
      if(choose(id))void ink.acceptInk?.();
    }catch(err){
      if(live())suggestionNote=err.noKey?'请先设置 API':err.invalidJson?'款式不符，请重试':
        err.timeout?'请求超时，请重试':'梳妆失败，请重试';
    }finally{
      if(controller===pending){pending=null;updateState()}
    }
  }
  function tab(key){
    if(!owner||(!Object.hasOwn(groups,key)&&!(headPart(key)&&headTabAllowed(owner,key))))return;
    stopDressing();
    inspected=null;
    const head=headPart(key),refocus=headPart(part)!==head;
    part=key;
    // 切到另一部位只收起推荐。切回来仍认行囊原件，不借发饰配妆。
    const canAsk=head&&accessory&&owner.inventory?.includes(accessory)&&dressingAllowed(accessory,key,owner);
    if(refocus)frameHead(true);
    panel.querySelectorAll('nav button').forEach((btn,i)=>btn.setAttribute('aria-pressed',[...Object.keys(groups),...Object.keys(heads)][i]===key));
    const list=find('#fitItems');
    list.setAttribute('aria-label',head?headLabels[key]:labels[key]);
    list.classList.toggle('fit-looks',head);
    swatchObserver?.disconnect();
    if(head){
      const ask=canAsk?'<button id="fitAsk" onclick="Fitting.dress()"><span></span><small aria-live="polite"></small></button>':'';
      list.innerHTML=ask+Object.entries(heads[key]).filter(([id])=>headAllowed(owner,key,id)).map(([id,name])=>
        `<button data-id="${id}" onclick="Fitting.choose(this.dataset.id)"><span class="fit-head-swatch" aria-hidden="true"></span><span>${name}</span><small></small></button>`
      ).join('');
    }else{
      list.innerHTML=Object.entries(groups[key]).filter(([id])=>canWear(owner,id)).map(([id,name])=>
        `<button data-id="${id}" onclick="Fitting.choose(this.dataset.id)" aria-describedby="fit-info-${id}"><span class="fit-swatch ${key}" data-garment="${id}"></span>${name}<small></small><span class="fit-info" id="fit-info-${id}" hidden></span></button>`
      ).join('')||'<p class="fit-empty">尚无已获得的服饰</p>';
    }
    list.scrollTo(0,0);
    const swatches=list.querySelectorAll('.fit-swatch,.fit-head-swatch');
    // 按可见范围取样，发型配当前试妆、妆容配当前试发，不下载整套组合图。
    const paint=async swatch=>{
      if(!owner||!swatch.isConnected)return;
      if(!head){
        const dye=Wardrobe.dyes[swatch.dataset.garment];
        if(dye){
          swatch.style.backgroundImage=`linear-gradient(${dye.tint}66,${dye.tint}66),url('${url(dye.source)}')`;
          return;
        }
        swatch.style.backgroundImage=`url('${url(swatch.dataset.garment)}')`;
        return;
      }
      const id=swatch.parentElement.dataset.id;
      try{
        const layer=await face(key==='hair'?id:draft.hair,key==='makeup'?id:draft.makeup);
        if(owner&&swatch.isConnected)thumbnail(swatch,key,layer.makeHead());
      }catch{
        if(swatch.isConnected)swatch.textContent='未载入';
      }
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
    if(!canAsk)reveal();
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
  function dyedSkirt(image,dye){
    const layer=document.createElement('canvas');
    layer.width=image.naturalWidth;layer.height=image.naturalHeight;
    const g=layer.getContext('2d');
    g.drawImage(image,0,0);
    g.globalCompositeOperation='source-atop';
    g.fillStyle=dye.tint+'66';
    g.fillRect(0,0,layer.width,layer.height);
    layer.src=dye.award; // FitSeams 按原稿和裁片编号缓存褶裥
    return layer;
  }
  function preview(){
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
    // 列表和存档头像仍取原图，仅实际试穿时按需解码。旧离线缓存缺图时回退。
    const dye=!full&&Wardrobe.dyes[skirt];
    const garment=sameBody?null:internal&&full==='feideng'
      ?source(url('feideng-hd')).catch(()=>loadImage(url(full)))
      :loadImage(url(full||dye?.source||skirt));
    Promise.all([face(hair,makeup),garment,blouse,reference])
      .then(([{portrait,makeHead},bottom,upper,hands])=>{
        if(!owner||token!==stageRequest)return;
        const head=sameHead?shown.head:makeHead();
        const detail=sameBody?shown.detail:full==='feideng'&&bottom.naturalWidth===2048?bottom:null;
        if(detail&&!sameBody){
          // 原拼接和手位使用 1024 × 1536 坐标，不改变其他衣片的合成路径。
          bottom=document.createElement('canvas');
          bottom.width=art.width;bottom.height=art.height;
          const g=bottom.getContext('2d');
          g.imageSmoothingQuality='high';
          g.drawImage(detail,0,0,bottom.width,bottom.height);
        }
        if(!sameBody&&(!ctx||!FitSeams.paint(art,{portrait,hands,head:null,top:upper,skirtId:artId(dye?.source||skirt),skirt:full?null:dye?dyedSkirt(bottom,dye):bottom,
          full:full?bottom:null,id:artId(full||top)})))throw Error('无法合成立绘');
        shown={key,body,hair,makeup,head,detail};
        const swatch=find('#fitItems [aria-pressed=true] .fit-head-swatch');
        if(swatch&&!swatch.firstElementChild)thumbnail(swatch,part,head);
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
  const hasChanges=()=>selectedPiece!==(owner.dressLayers?.hairPiece||null)||Object.keys(draft).some(key=>draft[key]!==worn[key]);
  function updateState(){
    panel.querySelectorAll('nav button').forEach(btn=>{
      const key=btn.dataset.fitHead;
      btn.disabled=!!key&&!headTabAllowed(owner,key);
      if(key&&headTabAllowed(owner,key)){
        const small=btn.querySelector('small')||btn.appendChild(document.createElement('small'));
        small.textContent=heads[key][headId(key,draft[key])];
      }
    });
    updateSuggestion();
    const changed=hasChanges();
    find('#fitState').textContent=pending?'梳妆中':changed?'试穿中':'已穿着';
    find('#fitClothes button').disabled=!changed;
    find('#fitClothes .btn-paper').disabled=!!pending||!changed||shown?.key!==stageKey;
  }
  function render(){
    stage.setAttribute('aria-label',[groups.full[draft.full]||groups.top[draft.top]+'、'+groups.skirt[draft.skirt],
      heads.hair[draft.hair],heads.makeup[draft.makeup]].filter(Boolean).join('、'));
    preview();
    updateState();
    const head=headPart(part);
    panel.querySelectorAll('#fitItems button[data-id]').forEach(btn=>{
      const id=btn.dataset.id, selected=id===draft[part]&&(head||!draft.full||part==='full');
      btn.setAttribute('aria-pressed',selected);
      btn.querySelector('small').textContent=id===worn[part]&&(head||part==='full'||!worn.full)?'已穿着':selected?'试穿中':'';
      if(head)return;
      const g=Wardrobe.byId.get(id);
      const show=id===inspected, info=btn.querySelector('.fit-info');
      btn.classList.toggle('fit-inspecting',show);
      info.hidden=!show;
      if(show)info.innerHTML=`<span class="fit-tags"><b>${g.color}</b><b>${g.style}</b></span><span>${g.description}</span><span class="fit-hint">再点试穿</span>`;
    });
  }
  function confirm(){
    if(!owner||owner!==state)return close();
    if(pending||shown?.key!==stageKey||!hasChanges())return;
    const previous=state.dressLayers, previousOwned=state.wardrobeOwned;
    const changedClothes=Object.keys(groups).some(key=>draft[key]!==worn[key]),changedHair=draft.hair!==worn.hair;
    const garments=Object.keys(groups).map(key=>draft[key]);
    if(garments.some(id=>id&&!canWear(state,id)))return;
    if(internal&&Object.keys(heads).some(key=>!Object.hasOwn(heads[key],draft[key])))return;
    if((internal||changedHair)&&!headAllowed(state,'hair',draft.hair))return;
    if(changedClothes)state.wardrobeOwned=[...Wardrobe.owned(state)];
    state.dressLayers={...previous,...draft};
    if(internal||changedHair)Keepsakes.bindHair(state,selectedPiece);
    if(!persistCurrent()){
      state.dressLayers=previous;
      if(previousOwned===undefined)delete state.wardrobeOwned;else state.wardrobeOwned=previousOwned;
      find('#fitState').textContent='保存失败';
      return;
    }
    syncActionState();
    if(currentXunCheckpoint()){
      const savedOwned=Wardrobe.owned(safePoint.state);
      if(changedClothes&&garments.every(id=>!id||savedOwned.has(id)||Wardrobe.unlocked(id))){
        safePoint.state.wardrobeOwned=[...savedOwned];
        safePoint.state.dressLayers={...safePoint.state.dressLayers,top:draft.top,skirt:draft.skirt,full:draft.full};
      }
      // 内测发妆不依赖旬首是否已经拥有这件衣服，也不复制本旬新取得的物品。
      if(internal)safePoint.state.dressLayers={...safePoint.state.dressLayers,hair:Dressing.available(safePoint.state,draft.hair)?draft.hair:safePoint.state.dressLayers?.hair,makeup:draft.makeup};
      if(internal)Keepsakes.bindHair(safePoint.state,selectedPiece);
      else if(changedHair&&Dressing.available(safePoint.state,draft.hair)){
        safePoint.state.dressLayers={...safePoint.state.dressLayers,hair:draft.hair};
        Keepsakes.bindHair(safePoint.state,selectedPiece);
      }
    }
    // 细绘图只用于试穿，确认后和重新读档共用原头像合成。
    current=shown.detail?null:{key:avatarKey(draft),ready:Promise.resolve(snapshot(shown.head,art))};
    refreshAvatars();
    close();
    toast('已换装');
  }
  function choose(id){
    if(!owner||owner!==state||typeof id!=='string')return;
    if(headPart(part)){
      if(!headTabAllowed(owner,part)||!headAllowed(owner,part,id))return;
      stopDressing();
      if(part==='hair')selectedPiece=id!=='original'&&!Dressing.exclusive.has(id)&&accessory?.pieceId&&
        owner.inventory.includes(accessory)&&dressingAllowed(accessory,'hair')?accessory.pieceId:null;
    }else{
      if(!Object.hasOwn(groups[part],id)||!canWear(owner,id))return;
      if(inspected!==id){inspected=id;render();return}
      if(part!=='full')draft.full=null;
    }
    draft[part]=id;inspected=null;render();reveal();return true;
  }
  function reset(){
    if(!owner)return;
    draft={...worn};
    selectedPiece=owner.dressLayers?.hairPiece||null;
    tab(headPart(part)?part:worn.full?'full':part==='full'?'top':part);
  }
  return {open,close,confirm,tab,refreshAvatars,dressingEnabled:internal,freeLooks:internal,dress,choose,reset};
})();
