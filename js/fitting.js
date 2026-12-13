/* 只在确认时写入当前对局。衣片使用同一张 1024 × 1536 画布。 */
const Fitting=(()=>{
  const groups={top:{haitang:'海棠织金',qiushui:'秋水双鸾'},skirt:{brocade:'海棠织金',luan:'秋水双鸾'}};
  const url=id=>'assets/appearance/'+id+'.webp';
  const panel=document.getElementById('fitting');
  const find=sel=>panel.querySelector(sel);
  let owner,worn,draft,part;
  function open(){
    if(!state||panel.open)return;
    owner=state;
    worn={top:state.dressLayers?.top==='qiushui'?'qiushui':'haitang',skirt:state.dressLayers?.skirt==='luan'?'luan':'brocade'};
    draft={...worn};
    tab('top');
    panel.showModal();
    const modal=find('.restmodal');
    modal.getBoundingClientRect();
    modal.classList.add('on');
  }
  function close(){
    owner=null;
    const modal=find('.restmodal');
    modal.classList.remove('on');
    Promise.allSettled(modal.getAnimations().map(a=>a.finished)).then(()=>panel.close());
  }
  function tab(key){
    part=key;
    panel.querySelectorAll('nav button:enabled').forEach((btn,i)=>btn.setAttribute('aria-pressed',Object.keys(groups)[i]===key));
    find('#fitItems').setAttribute('aria-label',part==='top'?'上装':'下装');
    find('#fitItems').innerHTML=Object.entries(groups[key]).map(([id,name])=>
      `<button data-id="${id}" onclick="Fitting.choose(this.dataset.id)"><span class="fit-swatch ${key}" style="background-image:url('${url(id)}')"></span>${name}<small></small></button>`).join('');
    render();
  }
  function render(){
    const changed=draft.top!==worn.top||draft.skirt!==worn.skirt;
    const stage=find('.fit-stage');
    stage.setAttribute('aria-label',groups.top[draft.top]+'、'+groups.skirt[draft.skirt]);
    [draft.skirt,draft.top,'portrait'].forEach((id,i)=>{
      const img=stage.children[i];
      if(img.getAttribute('src')!==url(id))img.src=url(id);
    });
    find('#fitState').textContent=changed?'试穿中':'已穿着';
    panel.querySelectorAll('footer button').forEach(btn=>btn.disabled=!changed);
    panel.querySelectorAll('#fitItems button').forEach(btn=>{
      const id=btn.dataset.id, selected=id===draft[part];
      btn.setAttribute('aria-pressed',selected);
      btn.querySelector('small').textContent=id===worn[part]?'已穿着':selected?'试穿中':'';
    });
  }
  function confirm(){
    if(!owner||owner!==state)return close();
    const previous=state.dressLayers;
    state.dressLayers={...draft};
    if(!persistCurrent()){state.dressLayers=previous;return}
    if(safePoint?.state?.turn===state.turn)safePoint.state.dressLayers={...draft};
    close();
    toast('已换装');
  }
  return {open,close,confirm,tab,choose(id){if(Object.hasOwn(groups[part],id)){draft[part]=id;render()}},
    reset(){draft={...worn};render()}};
})();
