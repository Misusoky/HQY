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
    const ml=s.mainLine,def=MAIN_LINES[ml?.id],ready=LifeEndings.available(s);
    const heading='<div class="fan-scroll-progress"><strong>入宫心愿 · '+text(def?.name||'未记')+'</strong><span>入宫'+text(LifeEndings.tenure(s))+'</span></div>';
    const wish=def?note(def.wish)+note(ml.openingBuff||def.buff)+note(def.longBuff):'';
    const endings=ready.map(id=>{
      const r=LifeEndings.routes[id];
      return '<article class="scroll-ending"><div class="fan-scroll-progress"><strong>'+text(r.label)+'</strong><span>已达成</span></div>'+
        '<button type="button" class="btn btn-paper" onclick="ButterflyChronicle.requestEnd(\''+id+'\')">选择此结局</button></article>';
    }).join('');
    return heading+wish+'<section class="scroll-endings"><h3 class="fan-scroll-heading">人生结局</h3>'+
      note(ready.length?'可选择结局，也可以继续游玩。':'你的人生仍在继续，尚未达成结局。')+
      endings+'</section>';
  }
  function open(){
    if(!state||phase!=='FOCUS_SELECT'||state.butterflyEnd||state.heqinFinale||state.tutorialOpening||state.layoutReveal)return;
    if(document.getElementById('sheet')?.classList.contains('on'))UI.closeSheet();
    if(phase!=='FOCUS_SELECT'||Game._questOpen)return;
    LifeEndings.sync(state);
    const fresh=unread(state);
    LifeEndings.read(state);
    body().innerHTML=UI.markHtml(directory());
    UI.openNativePopup(dialog());
    document.getElementById('fanScrollTitle').focus({preventScroll:true});
    body().scrollTop=0;
    UI.syncFestivalBadge();
    if(fresh)saveActionProgress();
  }
  function close(){if(dialog()?.open)UI.closeNativePopup(dialog())}
  return {open,close,unread,directory,palace};
})();
