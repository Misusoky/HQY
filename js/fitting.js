/* 只在确认时写入当前对局。衣片使用同一张 1024 × 1536 画布。 */
const Fitting=(()=>{
  const groups={
    top:{"haitang":"海棠织金","qiushui":"秋水双鸾","shuangting":"霜庭鹤影","zhideng":"栀灯绣影","jiangxue":"绛雪折梅","fuqu":"芙蕖照影","guiyue":"桂月停云","xuezhu":"雪竹初晴","yuelan":"月蓝疏杏","jiangxiu":"绛岫归云","yanshui":"烟水汀州"},
    skirt:{"brocade":"海棠织金","luan":"秋水双鸾","shuangting-skirt":"霜庭鹤影","zhideng-skirt":"栀灯绣影","jiangxue-skirt":"绛雪折梅","fuqu-skirt":"芙蕖照影","guiyue-skirt":"桂月停云","xuezhu-skirt":"雪竹初晴","yuelan-skirt":"月蓝疏杏","jiangxiu-skirt":"绛岫归云","yanshui-skirt":"烟水汀州"}
  };
  const url=id=>'assets/appearance/'+id+'.webp';
  const panel=document.getElementById('fitting');
  const find=sel=>panel.querySelector(sel);
  let owner,worn,draft,part;
  function open(){
    if(!state||panel.open)return;
    owner=state;
    const saved=state.dressLayers || {};
    const valid=(key,fallback)=>typeof saved[key]==='string'&&Object.hasOwn(groups[key],saved[key])?saved[key]:fallback;
    worn={top:valid('top','haitang'),skirt:valid('skirt','brocade')};
    draft={...worn};
    tab('top');
    panel.showModal();
    reveal();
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
    reveal();
  }
  function reveal(){
    if(panel.open)find('#fitItems [aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'});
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
    reset(){draft={...worn};render();reveal()}};
})();
