/* 只在确认时写入当前对局。衣片使用同一张 1024 × 1536 画布。 */
const Fitting=(()=>{
  const labels={top:'上装',skirt:'下装',full:'全身'};
  const groups=Object.fromEntries(Object.keys(labels).map(part=>[part,Object.fromEntries(Wardrobe.catalog.filter(g=>g.part===part).map(g=>[g.id,g.name]))]));
  const url=id=>'assets/appearance/'+id+'.webp'+(id==='fuqu-skirt'?'?v=178':'');
  const panel=document.getElementById('fitting');
  const find=sel=>panel.querySelector(sel);
  let owner,worn,draft,part,inspected=null,swatchObserver=null;
  function canWear(s,id){
    return Wardrobe.byId.has(id)&&(location.hostname==='dev.hongqiangyin-preview.pages.dev'||Wardrobe.owned(s).has(id));
  }
  function open(){
    if(!state||panel.open)return;
    owner=state;stageKey='';
    const saved=state.dressLayers || {};
    const valid=(key,fallback)=>typeof saved[key]==='string'&&Object.hasOwn(groups[key],saved[key])?saved[key]:fallback;
    worn={top:valid('top','haitang'),skirt:valid('skirt','brocade'),full:valid('full',null)};
    draft={...worn};
    tab(worn.full?'full':'top');
    panel.showModal();
    reveal();
    const modal=find('.restmodal');
    modal.getBoundingClientRect();
    modal.classList.add('on');
  }
  function close(){
    owner=null;stageRequest++;
    stopMotion();
    swatchObserver?.disconnect();
    const modal=find('.restmodal');
    modal.classList.remove('on');
    Promise.allSettled(modal.getAnimations().map(a=>a.finished)).then(()=>panel.close());
  }
  function tab(key){
    if(!Object.hasOwn(groups,key))return;
    inspected=null;
    part=key;
    panel.querySelectorAll('nav button:enabled').forEach((btn,i)=>btn.setAttribute('aria-pressed',Object.keys(groups)[i]===key));
    find('#fitItems').setAttribute('aria-label',labels[key]);
    const list=find('#fitItems');
    list.innerHTML=Object.entries(groups[key]).filter(([id])=>canWear(owner,id)).map(([id,name])=>
      `<button data-id="${id}" onclick="Fitting.choose(this.dataset.id)" aria-describedby="fit-info-${id}"><span class="fit-swatch ${key}" data-garment="${id}"></span>${name}<small></small><span class="fit-info" id="fit-info-${id}" hidden></span></button>`).join('')||'<p class="fit-empty">尚无已获得的服饰</p>';
    list.scrollTo(0,0);
    swatchObserver?.disconnect();
    const swatches=list.querySelectorAll('.fit-swatch');
    const paint=swatch=>{swatch.style.backgroundImage=`url('${url(swatch.dataset.garment)}')`};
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
  let stageKey='',stageRequest=0,motion=null;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function stopMotion(){
    if(!motion)return;
    cancelAnimationFrame(motion.frame);
    motion.layer.remove();
    motion.canvas.style.visibility='';
    motion=null;
  }
  reduced.addEventListener?.('change',event=>{if(event.matches)stopMotion()});
  function capture(canvas){
    if(canvas.hidden||!panel.open||reduced.matches)return null;
    // 临时画布按预览尺寸分配，不逐帧重做 1024 × 1536 的衣片合成。
    const box=canvas.getBoundingClientRect();
    const w=Math.round(Math.min(box.width,box.height*2/3,440));
    if(w<40)return null;
    const before=document.createElement('canvas');
    before.width=w;before.height=Math.round(w*1.5);
    const ctx=before.getContext('2d');
    if(!ctx)return null;
    ctx.drawImage(motion?.layer||canvas,0,0,before.width,before.height);
    return before;
  }
  function dissolve(stage,canvas,before){
    const layer=document.createElement('canvas'),w=before.width,h=before.height;
    layer.width=w;layer.height=h;
    layer.className='fit-dissolve';
    layer.setAttribute('aria-hidden','true');
    const ctx=layer.getContext('2d');
    if(!ctx)return;
    ctx.drawImage(before,0,0);
    stage.appendChild(layer);
    canvas.style.visibility='hidden';
    const active=motion={canvas,layer,frame:0};
    // 从肩线向下展开，错列圆点长大并连成整片；脸和发型始终用同一层。
    const start=Math.max(0,Math.floor(h*277/1536)-3),spacing=7,dots=[];
    for(let row=0,y=start;y<h+spacing;y+=spacing,row++){
      for(let col=0,x=row%2?spacing/2:0;x<w+spacing;x+=spacing,col++){
        const variation=((row*29+col*17)%11)/10;
        dots.push([x,y, .55*(y-start)/(h-start)+.08*variation]);
      }
    }
    const next=document.createElement('canvas');next.width=w;next.height=h;
    next.getContext('2d').drawImage(canvas,0,0,w,h);
    const started=performance.now();
    const step=now=>{
      if(motion!==active)return;
      const t=(now-started)/380;
      if(t>=1||!owner||reduced.matches){stopMotion();return}
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(before,0,0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0,0,w,start);
      for(const [x,y,delay] of dots){
        const p=Math.min(1,(t-delay)/.35);
        if(p<=0)continue;
        const r=spacing*.82*p*p*(3-2*p);
        ctx.moveTo(x+r,y);
        ctx.arc(x,y,r,0,Math.PI*2);
      }
      ctx.clip();
      ctx.clearRect(0,0,w,h);
      ctx.drawImage(next,0,0);
      ctx.restore();
      active.frame=requestAnimationFrame(step);
    };
    active.frame=requestAnimationFrame(step);
  }
  function preview(stage,layers){
    const key=layers.join('|');
    if(key===stageKey)return;
    const hadStage=!!stageKey;
    stageKey=key;
    const token=++stageRequest,canvas=stage.querySelector('canvas');
    if(!canvas)return;
    const pics=[...stage.querySelectorAll('img')];
    if(!hadStage){
      stopMotion();
      canvas.hidden=true;
      pics.forEach(img=>img.style.visibility='');
    }
    const fallback=()=>{
      if(!owner||token!==stageRequest)return;
      stopMotion();
      canvas.hidden=true;
      pics.forEach(img=>img.style.visibility='');
      stageKey='';
    };
    const ready=pics.map((img,i)=>{
      if(!layers[i])return Promise.resolve(null);
      if(img.complete&&img.naturalWidth)return Promise.resolve(img);
      return img.decode().then(()=>img);
    });
    Promise.all(ready).then(([bottom,top,portrait])=>{
      if(!owner||token!==stageRequest)return;
      const before=hadStage?capture(canvas):null;
      stopMotion();
      const single=!layers[1];
      if(!FitSeams.paint(canvas,{portrait,top,skirtId:layers[0],skirt:single?null:bottom,full:single?bottom:null,id:layers[1]||layers[0]})){fallback();return;}
      canvas.hidden=false;
      pics.forEach(img=>img.style.visibility='hidden');
      if(before)dissolve(stage,canvas,before);
    }).catch(fallback);
  }
  function render(){
    const changed=draft.full!==worn.full||draft.top!==worn.top||draft.skirt!==worn.skirt;
    const stage=find('.fit-stage');
    stage.setAttribute('aria-label',groups.full[draft.full]||groups.top[draft.top]+'、'+groups.skirt[draft.skirt]);
    const layers=draft.full?[draft.full,null,'portrait']:[draft.skirt,draft.top,'portrait'];
    layers.forEach((id,i)=>{
      const img=stage.children[i];
      img.hidden=!id;
      if(!id){img.removeAttribute('src');return}
      if(img.getAttribute('src')!==url(id))img.src=url(id);
    });
    preview(stage,layers);
    find('#fitState').textContent=changed?'试穿中':'已穿着';
    panel.querySelectorAll('footer button').forEach(btn=>btn.disabled=!changed);
    panel.querySelectorAll('#fitItems button').forEach(btn=>{
      const id=btn.dataset.id, selected=id===draft[part];
      btn.setAttribute('aria-pressed',selected);
      const g=Wardrobe.byId.get(id);
      const show=id===inspected, info=btn.querySelector('.fit-info');
      btn.classList.toggle('fit-inspecting',show);
      btn.querySelector('small').textContent=id===worn[part]&&(part==='full'||!worn.full)?'已穿着':selected&&(part==='full'||!draft.full)?'试穿中':'';
      info.hidden=!show;
      if(show)info.innerHTML=`<span class="fit-tags"><b>${g.color}</b><b>${g.style}</b></span><span>${g.description}</span><span class="fit-hint">再点试穿</span>`;
    });
  }
  function confirm(){
    if(!owner||owner!==state)return close();
    const previous=state.dressLayers, previousOwned=state.wardrobeOwned, permitted=Wardrobe.owned(state);
    if(Object.values(draft).some(id=>id&&!canWear(state,id)))return;
    state.wardrobeOwned=[...permitted];
    state.dressLayers={...draft};
    if(!persistCurrent()){
      state.dressLayers=previous;
      if(previousOwned===undefined)delete state.wardrobeOwned;else state.wardrobeOwned=previousOwned;
      return;
    }
    syncActionState();
    if(safePoint?.state?.turn===state.turn){
      const savedOwned=Wardrobe.owned(safePoint.state);
      if(Object.values(draft).every(id=>!id||savedOwned.has(id))){
        safePoint.state.wardrobeOwned=[...savedOwned];
        safePoint.state.dressLayers={...draft};
      }
    }
    close();
    toast('已换装');
  }
  return {open,close,confirm,tab,choose(id){
      if(!owner||owner!==state||!Object.hasOwn(groups[part],id)||!canWear(owner,id))return;
      if(inspected!==id){inspected=id;render();return}
      if(part!=='full')draft.full=null;
      draft[part]=id;inspected=null;render();
    },
    reset(){draft={...worn};tab(worn.full?'full':part==='full'?'top':part)}};
})();
