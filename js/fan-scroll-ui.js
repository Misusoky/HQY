/* 绘卷目录与锁定提示。新章走通常的剧情气泡，旧档固定对白只供回看。 */
const FanScrollUI=(()=>{
  let page=0,mode='directory',owner=null;
  const dialog=()=>document.getElementById('fanScrollDialog');
  const locked=()=>document.getElementById('fanScrollLocked');
  const body=()=>document.getElementById('fanScrollBody');
  const title=()=>document.getElementById('fanScrollTitle');
  const text=t=>esc(String(t??''));
  const choiceAttr=t=>escAttr(String(t??''));
  const chapterCount=ml=>MAIN_LINES[ml?.id]?.stages.length||0;
  const live=()=>typeof DestinyScenes!=='undefined'&&DestinyScenes.enabled(state);
  const canRead=()=>live()||fanScrollEnabled(state);
  const paragraph=t=>String(t||'').split(/\n\s*\n/).filter(Boolean).map(p=>'<p>'+text(p)+'</p>').join('');
  function top(bottom=false){
    title().focus({preventScroll:true});
    body().scrollTop=bottom?body().scrollHeight:0;
  }
  function summary(ml){
    if(!ml||!MAIN_LINES[ml.id])return '';
    const n=chapterCount(ml);
    return '<div class="fan-scroll-progress"><strong>'+text(MAIN_LINES[ml.id].name)+'</strong><span>'+
      (ml.finished?'已圆满':'第 '+ml.stage+' / '+n+' 阶')+'</span></div>';
  }
  function fallbackProgress(ml){
    const d=MAIN_LINES[ml?.id];if(!d)return '';
    const steps=d.stages.map((x,i)=>{
      const n=i+1,status=ml.finished||n<ml.stage?'已过':n===ml.stage?'当前':'未到';
      return '<li class="fan-chapter-row"><span>'+text(x.title)+'</span><small>'+status+'</small></li>';
    }).join('');
    return '<ul class="fan-chapter-list">'+steps+'</ul>';
  }
  function castList(){
    const people=live()?DestinyScenes.people(state):FanScroll.people(state);
    return people.length?'<section class="fan-cast"><h3>主线人物</h3>'+people.map(x=>
      '<button type="button" class="itemrow" data-cast="'+choiceAttr(x.id)+'" onclick="FanScrollUI.person(this.dataset.cast)"><span>'+text(x.name)+'</span><small>查看人物 ›</small></button>'
    ).join('')+'</section>':'';
  }
  function hasReplay(ml,n){
    const current=ml.destinyBook?.chapters?.[n],old=ml.fanScroll?.chapters?.[n];
    return !!((live()&&current?.done&&current.lines?.length)||old?.dialogue?.length||(!live()&&old?.opening));
  }
  function directory(ml){
    if(!ml)return '<p class="fan-scroll-prose">尚未选定命途。</p>';
    if(live()){
      const def=MAIN_LINES[ml.id],k=ml.stage,v=DestinyScenes.view(state,k);
      const button=n=>'data-chapter="'+n+'" onclick="FanScrollUI.pickPage('+n+')"';
      const current=ml.finished?'':'<section class="scroll-now"><h3>第 '+k+' 章 · '+text(v.heading)+'</h3><p>'+text(v.goal)+'</p>'+(v.direction?'<p>'+text(v.direction)+'</p>':'')+
        (v.available?'<button class="btn btn-primary btn-paper" aria-current="step" '+button(k)+'>'+(v.started?'继续':'开始')+'本章</button>':
          '<div class="scroll-need" aria-current="step" data-chapter="'+k+'"><strong>还需</strong>'+v.reasons.map(r=>'<p>'+text(r)+'</p>').join('')+'</div>')+'</section>';
      const previous=[],future=[];
      def.stages.forEach((_,i)=>{
        const n=i+1,c=DestinyScenes.view(state,n);
        if(c.completed)previous.push('<button class="fan-chapter-row" '+button(n)+(hasReplay(ml,n)?'':' disabled')+'><span>第 '+n+' 章 · '+text(c.heading)+'</span><small>'+(hasReplay(ml,n)?'回看 ›':'无对白')+'</small></button>');
        else if(n>k)future.push('<div class="itemrow"><span>第 '+n+' 章</span><span class="cnt">'+text(c.reasons[1]||'完成上一章')+'</span></div>');
      });
      const fold=(label,html)=>html?UI.destinyFold(label,html):'';
      return '<div class="fan-scroll-progress"><strong>'+text(def.name)+'</strong><span>'+(ml.finished?'已圆满':'共 '+def.stages.length+' 章')+'</span></div>'+
        current+UI.sheetDestiny(true,fold('往章回看',previous.reverse().join(''))+fold('后续章节',future.join('')));
    }
    if(!canRead())return summary(ml)+fallbackProgress(ml)+'<p class="sheet-note">这条命途的章节剧情暂未开放。</p>';
    return summary(ml)+(live()?'<p class="sheet-note">绘卷是你主动开启的命途主线。章节有要办的事，办成才推进命途；和日常聊天一样自由回话，没办完也能回来续。</p>':'')+'<ol class="fan-chapter-list">'+Array.from({length:chapterCount(ml)},(_,i)=>{
      const n=i+1,v=live()?DestinyScenes.view(state,n):FanScroll.chapter(state,n);
      const current=!ml.finished&&n===ml.stage;
      const status=v.completed?(hasReplay(ml,n)?'已过 · 回看':'已过 · 无对白'):v.available?(v.started?'继续':'可游玩'):'查看条件';
      const missing=current&&!v.available&&v.reasons?.length?'<div class="sheet-note">'+text(v.reasons[0])+(v.reasons.length>1?' 等 '+v.reasons.length+' 项':'')+'</div>':'';
      const objective=live()&&v.available&&v.goal?'<div class="sheet-note">本章要事：'+text(v.goal)+'</div>':'';
      return '<li><button type="button" class="fan-chapter-row" '+(current?'aria-current="step" ':'')+'data-chapter="'+n+'" onclick="FanScrollUI.pickPage(Number(this.dataset.chapter))">'+
        '<span><small>'+(current?'当前 · ':'')+'第 '+n+' 章</small> '+text(v.completed||v.available?(v.heading||MAIN_LINES[ml.id].stages[n-1].title):'？？？')+'</span><small>'+status+'</small></button>'+objective+missing+'</li>';
    }).join('')+'</ol>'+castList();
  }
  function bubble(kind,content,who){
    if(!content)return '';
    if(kind==='narr')return '<div class="bubble narr fan-scene-narr">'+paragraph(content)+'</div>';
    return '<div class="msg '+kind+'"><div class="mcol"><div class="mwho">'+text(who)+'</div><div class="bubble '+kind+'">'+text(content)+'</div></div></div>';
  }
  function scene(){
    const record=live()?state.mainLine.destinyBook?.chapters?.[page]:null;
    if(record?.done&&record.lines?.length){
      return '<h3 class="fan-scroll-heading">'+text(DestinyScenes.card(state,page).title)+'</h3><div class="fan-fixed-chat" role="log" aria-label="剧情对白">'+
        record.lines.map(x=>bubble(x.who==='me'?'me':x.who==='npc'?'npc':'narr',x.text,x.who==='me'?state.protagonist.name:x.name)).join('')+(record.ending?bubble('narr',record.ending):'')+'</div>';
    }
    if(live()&&!state.mainLine.fanScroll?.chapters?.[page]?.dialogue?.length)
      return '<p class="fan-scroll-prose">此章已过，旧档没有可回看的对白。</p>';
    const v=FanScroll.inspect(state,page),book=state.mainLine.fanScroll,c=book?.chapters?.[page]||{},turns=Array.isArray(c.dialogue)?c.dialogue:[];
    const done=c.done||page<state.mainLine.stage||state.mainLine.finished;
    const opening=c.opening||(!done?v.body:'');
    const transcript=turns.map(t=>bubble('me',t.player,state.protagonist.name||'你')+bubble('npc',t.reply,t.speaker||'御前')+bubble('narr',t.narr)).join('');
    const choices=!done?v.choices.map(c=>{
      const line=FanChapterData.line(state,page,c.id,book);
      return '<button class="btn btn-line" type="button" data-choice="'+choiceAttr(c.id)+'" onclick="FanScrollUI.act(this.dataset.choice)">'+text(line?.label||c.label)+'</button>';
    }).join(''):'';
    return '<h3 class="fan-scroll-heading">'+text(v.heading||v.title)+'</h3><div class="fan-fixed-chat" role="log" aria-label="剧情对白">'+
      bubble('narr',opening)+transcript+(!turns.length&&done?bubble('narr',v.body):'')+
      (!done&&!choices&&v.reason?bubble('narr',v.reason):'')+'</div><div class="fan-scroll-options">'+choices+'</div>';
  }
  function render(){
    const ml=state?.mainLine;
    title().textContent=mode==='scene'?'剧情对话':'绘卷';
    document.getElementById('fanScrollBack').hidden=mode!=='scene';
    dialog().classList.toggle('fan-scroll-scene',mode==='scene');
    const html=mode==='scene'?scene():directory(ml);
    body().innerHTML=UI.markHtml(html);
  }
  function persist(){
    if(!persistCurrent())toast('无法保存本章，请先备份存档。',4000);
  }
  function open(){
    if(!state||phase!=='FOCUS_SELECT')return;
    if(!state.mainLine)return UI.openSheet('命途');
    if(document.getElementById('sheet')?.classList?.contains('on'))UI.closeSheet();
    owner=state;page=0;mode='directory';
    if(live())DestinyScenes.noteContacts(state);
    else if(canRead()&&FanScroll.seed(state))persist();
    render();if(!dialog().open)UI.openNativePopup(dialog());top();
  }
  function close(){
    if(locked()?.open)UI.closeNativePopup(locked());
    const d=dialog();
    if(!d?.open)return;

    UI.closeNativePopup(d);
  }
  function openViaSheet(name,param){
    if(!dialog()?.open||state!==owner)return;
    const s=owner;
    dialog().addEventListener('close',()=>{if(state===s)UI.openSheet(name,null,param);},{once:true});
    close();
  }
  function destiny(){showProgress();}
  function person(id){
    if((live()?DestinyScenes.people(state):FanScroll.people(state)).some(x=>x.id===id))openViaSheet('NPC详情',id);
  }
  function showProgress(){
    if(!dialog()?.open||state!==owner)return;
    mode='directory';page=0;render();top();
  }
  function back(){
    if(mode==='scene'){showProgress();return;}
    mode='directory';page=0;render();top();
  }
  function lockNotice(info){
    const message=document.getElementById('fanScrollLockedBody');
    document.getElementById('fanScrollLockedTitle').textContent=info.needsApi?'剧情对话接口不可用':'章节尚未解锁';
    message.replaceChildren(...(info.reasons||[]).map(r=>{
      const p=document.createElement('p');p.textContent=r;return p;
    }));
    UI.openNativePopup(locked());
  }
  function closeLocked(){UI.closeNativePopup(locked());}
  function pickPage(n){
    if(state!==owner||mode!=='directory'||!canRead()||!Number.isInteger(n))return;
    if(live()){
      const v=DestinyScenes.view(state,n);if(!v)return;
      if(!v.completed&&!v.available){lockNotice(v);return;}
      if(v.completed){page=n;mode='scene';render();top();return;}
      if(!v.direction&&!routedModelReady('story')){
        const api=configuredApi(loadSettings(),'story');
        const reason=api.missing?'剧情对话所选的常用接口已删除，请在设置中重新分配。':
          api.profileId?.startsWith('@ink')?'本站不能使用所选笔墨，请为剧情对话分配个人接口。':
          '剧情对话尚未配置密钥。请在设置中填写个人接口的 API Key'+
          (typeof Trial!=='undefined'&&Trial.scope?'，或到「笔墨」为「剧情对话」选择徽墨或松烟墨。':'。');
        lockNotice({needsApi:true,reasons:[reason]});return;
      }
      const ctx=DestinyScenes.opener(state,n,emperorSceneId());
      if(!ctx)return;
      const s=state,d=dialog();
      d.addEventListener('close',()=>{
        if(state!==s||phase!=='FOCUS_SELECT'||!DestinyScenes.current(s,ctx))return;
        Game._lastAdj=null;Game._lastPlot=null;Game._pendingScheme=null;Game._lastFocus='绘卷·'+ctx.title;
        persist();
        const waiting=ctx.cloud&&DestinyScenes.guide(s,ctx).waiting;
        Game.openScene({eventSource:ctx.title,narrative:'',scene:{state:'ongoing',who:ctx.who,when:fmtTime(),where:ctx.where,parts:ctx.c.lines.length||waiting?[]:[{type:'narr',text:ctx.opening}]}},{localOpening:true,destiny:ctx});
        if(waiting)Game.bubble('narr','',ctx.opening);
        else if(!ctx.c.lines.length)
          Game.requestScene('由在场 NPC 开场，让玩家看见眼下正发生什么。不替玩家回答。','（绘卷开场）',undefined,true,true);
      },{once:true});
      close();
      return;
    }
    const v=FanScroll.chapter(state,n);
    if(!v.completed&&!v.available){lockNotice(v);return;}
    if(!v.completed&&!v.started){
      const result=FanScroll.begin(state,n);
      if(!result.ok){lockNotice({reasons:[result.reason]});return;}
      persist();
    }
    page=n;mode='scene';render();top();
  }
  function act(choice){
    if(live()||state!==owner||phase!=='FOCUS_SELECT'||!dialog()?.open||!canRead()||mode!=='scene')return;
    const ml=state.mainLine;
    if(ml.finished||ml.stage!==page)return;
    const v=FanScroll.inspect(state,page);
    if(!v?.available||!v.choices.some(x=>x.id===choice))return;
    let result;
    withDeltas(()=>{
      result=FanScroll.resolve(state,page,choice);
      if(!result?.ok)return;
      if(result.proof)mainLineAfterSettle();
      syncActionState();UI.updateStatusbar();persist();
    });
    if(!result?.ok){lockNotice({reasons:[result?.reason||'局面变了，这一步暂时走不通。']});return;}
    render();top(true);
  }
  return {directory,open,close,act,pickPage,destiny,showProgress,back,person,closeLocked};
})();
