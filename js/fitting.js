/* 衣装和发妆共用试穿草稿。立绘、头像只在确认后写入当前搭配。 */
const Fitting=(()=>{
  const labels={top:'上装',skirt:'下装',full:'全身'};
  const groups=Object.fromEntries(Object.keys(labels).map(part=>[part,Object.fromEntries(Wardrobe.catalog.filter(g=>g.part===part).map(g=>[g.id,g.name]))]));
  const {heads,labels:headLabels,headId}=Dressing;
  const headPart=key=>Object.hasOwn(heads,key);
  const headEnabled=true;
  const internal=location.hostname==='dev.hongqiangyin-preview.pages.dev';
  const url=id=>'assets/appearance/'+id+'.webp'+(id.startsWith('portraits/')?'?v=260':id==='fuqu-skirt'?'?v=178':id==='wardrobe-003'?'?v=385':'');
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
  let accessory=null,maid=null,pending=null,suggestionNote='',modelLooks=Object.create(null);
  function canWear(s,id){
    return Wardrobe.byId.has(id)&&(internal||Wardrobe.owned(s).has(id));
  }
  function equipped(s){
    const saved=s?.dressLayers||{};
    const valid=(key,fallback)=>typeof saved[key]==='string'&&Object.hasOwn(groups[key],saved[key])?saved[key]:fallback;
    const layers={top:valid('top','haitang'),skirt:valid('skirt','brocade'),full:valid('full',null)};
    if(headEnabled)for(const key of Object.keys(heads))layers[key]=headId(key,saved[key]);
    if(!Dressing.available(s,layers.hair))layers.hair='original';
    return layers;
  }
  function open(item=null){
    if(!state||panel.open)return;
    owner=state;stageKey='';part=null;zoom=0;view.hidden=true;
    worn=equipped(state);
    draft={...worn};modelLooks=Object.create(null);
    accessory=headEnabled&&item&&state.inventory?.includes(item)&&dressingAllowed(item)?item:null;
    maid=accessory?wlPick(activePersonalMaids(owner)):null;
    if(accessory)tab(Dressing.partOf(accessory));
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
    if(shown.detail&&scale>1&&zoom)ctx.drawImage(shown.detail,832,640,400,420,x+416*scale,y+320*scale,200*scale,210*scale);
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
  function face(hair,makeup,load=source,fitted=false){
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
      .then(([portrait,locks,skin])=>({portrait,makeHead:()=>FitSeams.headLayer(portrait,locks,hair,skin,makeup,fitted)}));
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
    const [{portrait,makeHead},upper]=await Promise.all([face(hair,makeup,loadImage,id==='wardrobe-003'),loadImage(url(id))]);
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
    const ask=internal?find('#fitAsk'):find('#fitAskPinned');
    if(!ask||!headPart(part))return;
    ask.disabled=!pending&&(!maid||!accessory);
    const title=pending?'取消梳妆':!accessory?'请侍女梳妆':maid?'请'+(maid.n.name||maid.id)+'梳妆':'暂无贴身侍女';
    if(internal){
      ask.querySelector('span').textContent=title;
      ask.querySelector('small').textContent=suggestionNote||accessory?.name||'';
    }else{
      ask.textContent=title;
      find('#fitAccessoryName').textContent=accessory?.name||(part==='hair'?'先选一件发饰':'先选一件妆品');
      find('#fitAskResult').textContent=suggestionNote;
      find('#fitAskResult').hidden=!suggestionNote;
    }
    for(const row of panel.querySelectorAll('[data-fit-accessory]')){
      row.disabled=!!pending;
      row.setAttribute('aria-pressed',owner?.inventory?.[Number(row.dataset.fitAccessory)]===accessory);
    }
  }
  async function dress(){
    if(pending){stopDressing();updateState();return}
    if(!headEnabled||!owner||owner!==state||!headPart(part)||!accessory||!maid)return;
    const s=owner,key=part,epoch=runEpoch,turn=s.turn,item=accessory,who=maid;
    const ready=()=>s.inventory?.includes(item)&&dressingAllowed(item,key)&&activePersonalMaids(s).some(r=>r.id===who.id);
    if(!ready()){suggestionNote='饰品或差事已变动';updateSuggestion();return}
    const choices=Dressing.choices(key,draft[key],item);
    if(!choices.length)return;
    if(rankGiftOf(item)){modelLooks[key]={id:choices[0].id,item,maidId:who.id};draft[key]=choices[0].id;render();return;}
    const controller=pending=new AbortController();
    suggestionNote='';
    const live=()=>controller===pending&&s===owner&&s===state&&turn===s.turn&&epoch===runEpoch;
    updateState();
    try{
      const id=await requestDressing(who.n.name||who.id,headLabels[key],item,choices,controller.signal);
      if(!live())return;
      if(!ready()){suggestionNote='饰品或差事已变动';return}
      if(!choices.some(row=>row.id===id)){suggestionNote='款式不符，请重试';return}
      if(internal)choose(id);
      else{
        modelLooks[key]={id,item,maidId:who.id};
        draft[key]=id;
        suggestionNote='已试梳「'+heads[key][id]+'」，确认后保存';
        render();
      }
    }catch(err){
      if(live())suggestionNote=err.noKey?'请先设置 API':err.invalidJson?'款式不符，请重试':
        err.timeout?'请求超时，请重试':'梳妆失败，请重试';
    }finally{
      if(controller===pending){pending=null;updateState()}
    }
  }
  function selectAccessory(index){
    if(internal||!owner||owner!==state||!headPart(part)||pending||!Number.isInteger(index))return;
    const item=owner.inventory?.[index];
    if(!dressingAllowed(item,part))return;
    if(item!==accessory){
      const staged=modelLooks[part];
      if(staged&&staged.item!==item){
        delete modelLooks[part];draft[part]=worn[part];
      }
      accessory=item;
      suggestionNote='';
    }
    maid=wlPick(activePersonalMaids(owner))||null;
    render();
  }
  // 随身用品缩略图按物件形制取样，保持发饰与妆品各自的图案。
  function accessoryPreview(item){
    const n=item.name||'',maker=/银|雪|白玉|珍珠/.test(n)?'#b4b3ae':/木|绢|绒/.test(n)?'#92725a':'#aa8550';
    const tint=/紫/.test(n)?'#a49aaa':/桃|海棠|宫花/.test(n)?'#c89692':/红|梅|珊瑚/.test(n)?'#a65451':/翠|碧|松石|竹|孔雀/.test(n)?'#739c8b':/蓝|星|燕/.test(n)?'#859cac':/玉兰|白玉|莲|珍珠/.test(n)?'#e3d9c4':'#d0a66d';
    const petal=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${tint}" stroke="#765951" stroke-width=".85"><path d="M0 0C-10-3-11-10-5-12C-1-13 0-9 0-7C2-14 9-13 11-8C13-4 6-1 4 0C12 0 14 6 9 9C5 13 1 6 0 3C-3 12-10 12-12 5C-13 1-6-2 0 0Z"/><circle r="2.3" fill="#c6a16b" stroke="#8c6b44"/></g>`;
    let body='';
    if(Dressing.partOf(item)==='makeup'){
      const rouge=/胭脂|口脂|唇脂/.test(n),brow=/黛/.test(n);
      body=brow?'<path d="M12 47Q25 40 45 17L51 20Q32 42 18 51Z" fill="#545858"/><path d="M45 17l5-5 5 4-4 4Z" fill="#a78a5b"/><ellipse cx="21" cy="44" rx="11" ry="5" fill="#7b7873"/><ellipse cx="21" cy="41" rx="11" ry="4" fill="#555756"/>':
        `<ellipse cx="32" cy="47" rx="21" ry="9" fill="#bdad95"/><path d="M11 34v13c0 11 42 11 42 0V34" fill="#e2d6bc"/><ellipse cx="32" cy="34" rx="21" ry="9" fill="#c7ad84"/><ellipse cx="32" cy="33" rx="17" ry="6" fill="${rouge?'#a95058':'#f0e6d5'}"/><path d="M11 44Q32 52 53 44" fill="none" stroke="#a78a5b"/><ellipse cx="42" cy="19" rx="17" ry="7" fill="#cfbd9a"/><path d="M25 19Q42 25 59 19" fill="none" stroke="#947755"/>`;
    }else if(/梳|篦/.test(n)){
      body=`<path d="M8 24Q32 2 56 24L51 39Q32 29 13 39Z" fill="${tint}" stroke="#7c8071"/><path d="M15 36v12m5-14v17m5-18v20m5-20v21m5-21v20m5-19v18m5-16v14m5-13v10" fill="none" stroke="${tint}" stroke-width="3" stroke-linecap="round"/><path d="M15 25Q32 12 49 25M20 25q6-8 12 0q6 8 12 0" fill="none" stroke="#d7c19a" stroke-width="1.5"/>`;
    }else if(/冠/.test(n)){
      body=`<path d="M8 43Q11 21 18 28L24 16 32 8 40 16 46 28Q53 21 56 43Q32 54 8 43Z" fill="${maker}" stroke="#806747"/><path d="M13 42Q32 24 51 42M18 33Q32 16 46 33" fill="none" stroke="#e0c9a1" stroke-width="2"/>${petal(32,28,.8)}<ellipse cx="32" cy="44" rx="5" ry="3" fill="${tint}"/>`;
    }else if(/宫花|绢花|绒花|一匣/.test(n)){
      body=`<path d="M12 40Q24 32 40 23L52 15" fill="none" stroke="#82765b" stroke-width="2"/><path d="M20 40Q9 29 17 27Q27 27 29 33M32 33Q41 40 46 32Q40 28 35 31" fill="#8c9778" stroke="#65765a"/>${petal(24,28,1.2)}${petal(43,22,.85)}${petal(35,41,.78)}`;
    }else{
      const pendant=/步摇|钗|铃|流苏/.test(n);
      const motif=/蝶/.test(n)?`<path d="M29 21Q15 4 12 15Q7 30 29 27Q13 32 21 41Q28 42 32 24Q40 41 49 36Q53 27 35 24Q56 15 48 8Q39 6 32 23Z" fill="${tint}" stroke="${maker}" stroke-width="1.4"/>`:/燕|凤|孔雀/.test(n)?`<path d="M18 26Q32 12 45 11L41 20 53 18 43 28 32 32 25 26 15 34Z" fill="${tint}" stroke="${maker}" stroke-width="1.4"/><circle cx="43" cy="17" r="1.2" fill="#614f47"/>`:/星|如意/.test(n)?`<path d="M31 8L35 19 47 20 38 27 42 38 31 31 21 38 24 27 15 20 27 19Z" fill="${tint}" stroke="${maker}" stroke-width="1.4"/>`:petal(33,20,1);
      body=`<path d="M43 10L14 53 9 57 12 49 38 7Z" fill="${maker}" stroke="#886e56" stroke-width=".7"/><path d="M40 22Q45 35 52 42" fill="none" stroke="${maker}" stroke-width="1.3"/>${motif}${pendant?`<path d="M33 28v20m8-19 5 17m-21-17-4 16" stroke="${maker}" fill="none" stroke-width="1.2"/><ellipse cx="33" cy="51" rx="2.8" ry="4" fill="${tint}"/><ellipse cx="46" cy="48" rx="2.6" ry="3.6" fill="${tint}"/><ellipse cx="21" cy="47" rx="2.6" ry="3.6" fill="${tint}"/>`:''}`;
    }
    return '<span class="fit-accessory-thumb" aria-hidden="true"><svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">'+body+'</svg></span>';
  }
  function tab(key){
    if(!owner||(!Object.hasOwn(groups,key)&&!(headEnabled&&headPart(key))))return;
    stopDressing();
    inspected=null;
    const head=headPart(key),refocus=headPart(part)!==head;
    part=key;
    if(head){
      const staged=modelLooks[key]?.item;
      if(staged&&owner.inventory?.includes(staged)&&dressingAllowed(staged,key))accessory=staged;
      else if(!dressingAllowed(accessory,key))accessory=null;
      maid=accessory?wlPick(activePersonalMaids(owner))||null:null;
    }
    const actionBar=find('#fitAskBar');
    if(actionBar){
      actionBar.hidden=internal||!head;
      find('.rm-card').classList.toggle('fit-with-ask',!actionBar.hidden);
    }
    if(refocus)frameHead(true);
    panel.querySelectorAll('nav button').forEach((btn,i)=>btn.setAttribute('aria-pressed',[...Object.keys(groups),...Object.keys(heads)][i]===key));
    const list=find('#fitItems');
    list.setAttribute('aria-label',head?headLabels[key]:labels[key]);
    list.classList.toggle('fit-looks',head);
    swatchObserver?.disconnect();
    if(head&&!internal){
      const rows=(owner.inventory||[]).map((item,i)=>({item,i})).filter(({item})=>dressingAllowed(item,key));
      const label=key==='hair'?'发式':'妆容';
      list.innerHTML=rows.length?rows.map(({item,i})=>'<button type="button" data-fit-accessory="'+i+'" onclick="Fitting.selectAccessory(Number(this.dataset.fitAccessory))">'+accessoryPreview(item)+'<span class="fit-accessory-title">'+esc(item.name)+'</span><small>×'+esc(item.count)+'</small></button>').join(''):
        '<p class="fit-empty">行囊里暂无'+(key==='hair'?'发饰':'妆品')+'。当前'+label+'：'+esc(heads[key][draft[key]])+'。</p>';
    }else if(head){
      const ask=accessory?'<button id="fitAsk" onclick="Fitting.dress()"><span></span><small aria-live="polite"></small></button>':'';
      list.innerHTML=ask+Object.entries(heads[key]).map(([id,name])=>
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
    if(!head||!accessory)reveal();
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
    const fitted=full==='wardrobe-003';
    const sameHead=shown&&shown.hair===hair&&shown.makeup===makeup&&shown.fitted===fitted;
    const reference=!sameBody&&source(url(FitPose.source));
    const blouse=!sameBody&&!full&&(top===FitPose.source?reference:loadImage(url(top)));
    const garment=sameBody?null:full==='feideng'?source(url('feideng-hd')).catch(()=>loadImage(url(full))):loadImage(url(full||skirt));
    Promise.all([face(hair,makeup,source,fitted),garment,blouse,reference])
      .then(([{portrait,makeHead},bottom,upper,hands])=>{
        if(!owner||token!==stageRequest)return;
        const head=sameHead?shown.head:makeHead();
        const detail=sameBody?shown.detail:full==='feideng'&&bottom.naturalWidth===2048?bottom:null;
        if(detail&&!sameBody){bottom=document.createElement('canvas');bottom.width=art.width;bottom.height=art.height;const g=bottom.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(detail,0,0,bottom.width,bottom.height);}
        if(!sameBody&&(!ctx||!FitSeams.paint(art,{portrait,hands,head:null,top:upper,skirtId:skirt,skirt:full?null:bottom,
          full:full?bottom:null,id:full||top})))throw Error('无法合成立绘');
        shown={key,body,hair,makeup,head,detail,fitted};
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
  const hasChanges=()=>Object.keys(draft).some(key=>draft[key]!==worn[key]);
  function updateState(){
    panel.querySelectorAll('nav button').forEach(btn=>{
      const key=btn.dataset.fitHead;
      btn.disabled=!!key&&!headEnabled;
      if(key&&headEnabled){
        const small=btn.querySelector('small')||btn.appendChild(document.createElement('small'));
        small.textContent=heads[key][draft[key]];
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
    const changedClothes=Object.keys(groups).some(key=>draft[key]!==worn[key]);
    const garments=Object.keys(groups).map(key=>draft[key]);
    if(garments.some(id=>id&&!canWear(state,id)))return;
    if(headEnabled&&Object.keys(heads).some(key=>!Object.hasOwn(heads[key],draft[key])))return;
    if(!Dressing.available(state,draft.hair))return;
    if(!internal&&Object.keys(heads).some(key=>{
      if(draft[key]===worn[key])return false;
      const look=modelLooks[key];
      return !look||look.id!==draft[key]||!state.inventory?.includes(look.item)||!dressingAllowed(look.item,key)||
        !activePersonalMaids(state).some(r=>r.id===look.maidId);
    })){suggestionNote='饰品或差事已变动，请重新梳妆';updateState();return;}
    if(changedClothes)state.wardrobeOwned=[...Wardrobe.owned(state)];
    state.dressLayers={...previous,...draft};
    if(!persistCurrent()){
      state.dressLayers=previous;
      if(previousOwned===undefined)delete state.wardrobeOwned;else state.wardrobeOwned=previousOwned;
      find('#fitState').textContent='保存失败';
      return;
    }
    syncActionState();
    if(safePoint?.state?.turn===state.turn){
      const savedOwned=Wardrobe.owned(safePoint.state);
      if(changedClothes&&garments.every(id=>!id||savedOwned.has(id))){
        safePoint.state.wardrobeOwned=[...savedOwned];
        safePoint.state.dressLayers={...safePoint.state.dressLayers,top:draft.top,skirt:draft.skirt,full:draft.full};
      }
      // 内测发妆不依赖旬首是否已经拥有这件衣服，也不复制本旬新取得的物品。
      if(headEnabled)safePoint.state.dressLayers={...safePoint.state.dressLayers,hair:Dressing.available(safePoint.state,draft.hair)?draft.hair:safePoint.state.dressLayers?.hair,makeup:draft.makeup};
    }
    current=shown.detail?null:{key:avatarKey(draft),ready:Promise.resolve(snapshot(shown.head,art))};
    refreshAvatars();
    close();
    toast('已换装');
  }
  function choose(id){
    if(!owner||owner!==state||typeof id!=='string')return;
    if(headPart(part)){
      if(!internal||!headEnabled||!Object.hasOwn(heads[part],id))return;
      stopDressing();
    }else{
      if(!Object.hasOwn(groups[part],id)||!canWear(owner,id))return;
      if(inspected!==id){inspected=id;render();return}
      if(part!=='full')draft.full=null;
    }
    draft[part]=id;inspected=null;render();reveal();
  }
  function reset(){
    if(!owner)return;
    draft={...worn};modelLooks=Object.create(null);
    tab(headPart(part)?part:worn.full?'full':part==='full'?'top':part);
  }
  return {open,close,confirm,tab,refreshAvatars,dressingEnabled:headEnabled,freeLooks:internal,dress,selectAccessory,choose,reset};
})();
