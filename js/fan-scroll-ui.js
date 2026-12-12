/* 绘卷只读/提交当折，角色和结果由固定剧情规则管理。 */
const FanScrollUI=(()=>{
  let page=1,recap='',owner=null;
  const dialog=()=>document.getElementById('fanScrollDialog');
  const body=()=>document.getElementById('fanScrollBody');
  const text=t=>esc(String(t??''));
  function top(){
    dialog().querySelector('#fanScrollTitle')?.focus({preventScroll:true});
    body().scrollTop=0;
  }
  function progress(ml,selected,interactive){
    const d=MAIN_LINES[ml?.id];if(!d)return '';
    const steps=d.stages.map((x,i)=>{
      const n=i+1,done=ml.finished||n<ml.stage,locked=n>ml.stage;
      const status=done?'已过':locked?'未到':'当前';
      const attrs=' aria-label="'+text(x.title+' · '+status)+'" '+(n===selected?'aria-current="step" ':'')+
        (interactive?' data-page="'+n+'" '+(locked?'disabled ':'')+'onclick="FanScrollUI.pickPage(Number(this.dataset.page))"':'');
      const content=text(x.title)+'<small>'+status+'</small>';
      return interactive?'<button class="btn btn-line fan-scroll-stage" type="button"'+attrs+'>'+content+'</button>':
        '<span class="fan-scroll-stage"'+attrs+'>'+content+'</span>';
    }).join('');
    return '<div class="fan-scroll-progress"><strong>'+text(d.name)+'</strong><span>'+ (ml.finished?'已圆满':'第 '+ml.stage+' / '+d.stages.length+' 阶')+
      '</span></div><nav class="fan-scroll-stages" aria-label="主线进度">'+steps+'</nav>';
  }
  function requirements(ml){
    const check=mlStageCheck(state,ml);
    if(!check||ml.finished)return '';
    const rows=check.reqs.map(r=>'<div class="fan-scroll-req">'+text(r.text)+'</div>').join('');
    return '<details class="fan-scroll-requirements"'+(!check.all?' open':'')+'><summary>本阶条件'+(check.all?' · 已齐':'')+'</summary>'+rows+'</details>';
  }
  function render(){
    const ml=state?.mainLine;
    if(!fanScrollEnabled(state)){
      const note=ml?'这条命途仍按原有方式推进。':'此档尚未定下命途。';
      body().innerHTML=progress(ml,ml?.stage,false)+requirements(ml)+'<p class="fan-scroll-prose">'+text(note)+'</p><button class="btn btn-line" type="button" onclick="FanScrollUI.destiny()">命途总览</button>';
      return;
    }
    const v=FanScroll.inspect(state,page),active=page===ml.stage&&!ml.finished;
    const choices=active&&v?.available&&(v.started||v.pickOnBegin)?(v.choices||[]).map(c=>
      '<button class="btn btn-line" type="button" data-choice="'+escAttr(String(c.id))+'" onclick="FanScrollUI.act(this.dataset.choice)">'+text(c.label)+'</button>'
    ).join(''):'';
    const action=active&&v?.available&&!v.started&&!v.pickOnBegin?
      '<button class="btn btn-primary btn-paper" type="button" onclick="FanScrollUI.act()">展开本折</button>':'';
    const advance=page<ml.stage?'<button class="btn btn-line" type="button" onclick="FanScrollUI.pickPage('+ml.stage+')">回到当前一折</button>':'';
    const block=active&&!v?.available?
      (v?.reason?'<p class="sheet-note">'+text(v.reason)+'</p>':''):'';
    const read=String(v?.body||(!active?'这折没有可回看的记录。':'')).split(/\n\s*\n/).filter(Boolean).map(p=>'<p>'+text(p)+'</p>').join('');
    body().innerHTML=UI.markHtml(progress(ml,page,true)+(active?requirements(ml):'')+
      '<h3 class="fan-scroll-heading">'+text(v?.heading||v?.title||MAIN_LINES.fan.stages[page-1].title)+'</h3>'+
      '<div class="fan-scroll-prose">'+read+'</div>'+
      (recap&&recap!==v?.body?'<p class="fan-scroll-prose fan-scroll-result" role="status">'+text(recap)+'</p>':'')+block+
      '<div class="fan-scroll-options">'+choices+action+advance+'</div>');
  }
  function open(){
    if(!state||phase!=='FOCUS_SELECT')return;
    owner=state;page=state.mainLine?.stage||1;recap='';
    render();UI.openNativePopup(dialog());top();
  }
  function close(){
    const d=dialog();
    if(!d?.open)return;
    if(state===owner&&document.getElementById('sheet')?.classList.contains('on')&&document.getElementById('sheetTitle')?.textContent==='命途')UI.renderSheet('命途',null,true);
    UI.closeNativePopup(d);
  }
  function destiny(){
    const d=dialog();
    if(d?.open)d.addEventListener('close',()=>UI.openSheet('命途'),{once:true});
    close();
  }
  function pickPage(n){
    if(state!==owner||!Number.isInteger(n)||n<1||n>(state.mainLine?.stage||1))return;
    page=n;recap='';render();top();
  }
  function act(choice){
    if(state!==owner||phase!=='FOCUS_SELECT'||!dialog()?.open||!fanScrollEnabled(state))return;
    const ml=state.mainLine;
    if(ml.finished||ml.stage!==page)return;
    const v=FanScroll.inspect(state,page);
    if(!v?.available)return;
    let result;
    withDeltas(()=>{
      result=v.started?FanScroll.resolve(state,page,choice):FanScroll.begin(state,page,choice);
      if(!result?.ok)return;
      if(result.proof){
        ml.beats[MAIN_LINES.fan.stages[page-1].beat.id]=state.turn;
        mainLineAfterSettle();
      }
      syncActionState();UI.updateStatusbar();
      if(!persistCurrent())toast('无法保存本折，请先备份存档。',4000);
    });
    recap=result?.ok?(result.recap||''):(result?.reason||'局面变了，这一步暂时走不通。');
    render();top();
  }
  return {open,close,act,pickPage,destiny};
})();
