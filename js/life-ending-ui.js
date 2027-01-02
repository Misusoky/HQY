const LifeEndingUI=(()=>{
  const dialog=()=>document.getElementById('fanScrollDialog');
  const body=()=>document.getElementById('fanScrollBody');
  const text=t=>esc(String(t??''));
  const note=t=>'<div class="sheet-note">'+text(t)+'</div>';
  const unread=s=>!!s&&LifeEndings.unread(s);
  function palace(s){
    if(!s||s.butterflyEnd||s.heqinFinale)return '';
    const ready=LifeEndings.available(s);
    return ready.length?'<section class="sec scroll-notice"><button type="button" class="itemrow" onclick="LifeEndingUI.open()" aria-haspopup="dialog"><span>可达成结局'+
      (unread(s)?' <i class="festival-unread" aria-label="未读"></i>':'')+'</span><span class="go">查看 ›</span></button>'+
      note(ready.map(id=>LifeEndings.routes[id].label).join('、'))+'</section>':'';
  }
  function directory(s=state){
    const ml=s.mainLine,def=MAIN_LINES[ml?.id];
    const heading='<div class="fan-scroll-progress"><strong>入宫心愿 · '+text(def?.name||'未记')+'</strong><span>入宫'+text(LifeEndings.tenure(s))+'</span></div>';
    const wish=def?note(def.wish)+note(wishOpeningDescription(s))+note(def.longBuff):'';
    const endings=LifeEndings.conditions(s).map(e=>{
      const r=LifeEndings.routes[e.id];
      return '<article class="scroll-ending"><div class="fan-scroll-progress"><strong>'+text(r.label)+'</strong><span>'+
        (e.done?'已达成':'未达成')+'</span></div>'+
        e.lines.map(l=>'<div class="sheet-note scroll-cond'+(l.ok?' is-ok':'')+'">'+(l.ok?'✓ ':'○ ')+text(l.t)+'</div>').join('')+
        (e.done?'<button type="button" class="btn btn-paper" onclick="ButterflyChronicle.requestEnd(\''+e.id+'\')">选择此结局</button>':'')+
        '</article>';
    }).join('');
    return heading+wish+'<section class="scroll-endings"><h3 class="fan-scroll-heading">人生结局</h3>'+
      endings+'</section>';
  }
  function awards(){
    let items;
    try{items=Achievements.list()}catch{return note('你暂时无法读取本机成就。')}
    return '<section class="scroll-endings">'+(items.map(item=>
      '<article class="scroll-ending"><div class="fan-scroll-progress"><strong>'+text(item.name)+'</strong><span>'+
      text(item.reward)+'</span></div>'+note(item.line)+(item.pending?
      '<button type="button" class="btn btn-line scroll-claim" onclick="LifeEndingUI.claim(\''+item.id+'\')">领取 '+item.pending+' 积分</button>':'')+'</article>').join('')||note('你尚未获得成就。'))+'</section>';
  }
  function tab(showAwards=false){
    if(showAwards&&typeof Achievements!=='undefined')Achievements.clearNotice();
    const button=(active,label,value)=>'<button type="button" aria-pressed="'+active+'" onclick="LifeEndingUI.tab('+value+')">'+label+'</button>';
    body().innerHTML='<div class="scroll-tabs" data-guide-page="'+(showAwards?'成就':'进度')+'">'+
      button(!showAwards,'进度',false)+button(showAwards,'成就',true)+'</div>'+
      (showAwards?awards():UI.markHtml(directory()));
    body().scrollTop=0;
  }
  function open(showAwards=false){
    if(!state||phase!=='FOCUS_SELECT'||state.butterflyEnd||state.heqinFinale||state.tutorialOpening||state.layoutReveal)return;
    if(document.getElementById('sheet')?.classList.contains('on'))UI.closeSheet();
    if(phase!=='FOCUS_SELECT'||Game._questOpen)return;
    LifeEndings.sync(state);
    const fresh=unread(state);
    LifeEndings.read(state);
    tab(showAwards);
    UI.openNativePopup(dialog());
    document.getElementById('fanScrollTitle').focus({preventScroll:true});
    body().scrollTop=0;
    UI.syncFestivalBadge();
    if(fresh)saveActionProgress();
    if(showAwards)Achievements.clearNotice();
    return true;
  }
  function claim(id){
    const owner=state,epoch=typeof runEpoch==='undefined'?null:runEpoch;
    function finish(){
      if(state!==owner||epoch!==null&&runEpoch!==epoch)return false;
      const ok=Achievements.claim(id);
      tab(true);
      toast(ok?'积分已领取':'暂时无法领取，请稍后再试');
      return ok;
    }
    // 支持 Web Locks 的浏览器中，两个页面同时点同一件奖励也要串行复核。
    if(typeof navigator==='undefined'||!navigator.locks?.request)return finish();
    const panel=body().querySelector('.scroll-tabs');
    return navigator.locks.request('hqy.scroll.awards.v1',()=>{
      if(!dialog().open||dialog().inert||body().querySelector('.scroll-tabs')!==panel)return false;
      return finish();
    }).catch(error=>{
      if(!['SecurityError','AbortError','InvalidStateError'].includes(error.name))throw error;
      if(state===owner)toast('浏览器暂时无法锁定本机奖励，请稍后再试');
      return false;
    });
  }
  function close(){if(dialog()?.open)UI.closeNativePopup(dialog())}
  return {tab,open,close,unread,directory,palace,claim};
})();
