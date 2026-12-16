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
  let stageKey='',stageRequest=0;
  function preview(stage,layers){
    const key=layers.join('|');
    if(key===stageKey)return;
    stageKey=key;
    const token=++stageRequest,canvas=stage.querySelector('canvas');
    if(!canvas)return;
    const pics=[...stage.querySelectorAll('img')];
    canvas.hidden=true;
    pics.forEach(img=>img.style.visibility='');
    const ready=pics.map((img,i)=>{
      if(!layers[i])return Promise.resolve(null);
      if(img.complete&&img.naturalWidth)return Promise.resolve(img);
      return img.decode().then(()=>img);
    });
    Promise.all(ready).then(([bottom,top,portrait])=>{
      if(!owner||token!==stageRequest)return;
      const single=!layers[1];
      if(!FitSeams.paint(canvas,{portrait,top,skirtId:layers[0],skirt:single?null:bottom,full:single?bottom:null,id:layers[1]||layers[0]}))return;
      canvas.hidden=false;
      pics.forEach(img=>img.style.visibility='hidden');
    }).catch(()=>{if(token===stageRequest)stageKey=''});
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
      if(show)info.innerHTML=`<span class="fit-tags"><b>${g.color}</b><b>${g.style}</b><b>${g.fabric}</b></span><span>${g.description}</span><span class="fit-hint">再点试穿</span>`;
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
