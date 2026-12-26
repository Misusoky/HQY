/* 住处、宫务与旧版的命途链接共用这一本目录。回看只读定稿和当时的对白。 */
const FanScrollUI=(()=>{
  let owner=null,view=null;
  const dialog=()=>document.getElementById('fanScrollDialog');
  const title=()=>document.getElementById('fanScrollTitle');
  const body=()=>document.getElementById('fanScrollBody');
  const text=t=>esc(String(t??''));
  const shown=()=>state&&state===owner&&phase==='FOCUS_SELECT'&&dialog().open&&!dialog().inert&&!state.butterflyEnd;
  const fold=(label,html)=>'<details class="destiny-fold"><summary>'+text(label)+'</summary>'+html+'</details>';
  const row=(label,note,action)=>'<button type="button" class="fan-chapter-row" onclick="'+action+'"><span>'+text(label)+'</span><small>'+text(note)+' ›</small></button>';
  const heading=t=>'<h3 class="fan-scroll-heading">'+text(t)+'</h3>';
  const empty=t=>'<p class="sheet-note">'+text(t)+'</p>';
  const storyName=r=>DestinyScenes.definition(r)?.title||'旧日一卷';
  function unread(s){
    return !!s&&(DestinyScenes.unread(s)||LifeEndings.unread(s));
  }
  function palace(s){
    if(!s||s.butterflyEnd||s.heqinFinale)return '';
    const list=DestinyScenes.available(s).filter(r=>DestinyScenes.playable(s,r)),newest=list.filter(r=>r.unread);
    const endings=LifeEndings.available(s);
    const note=newest.length?'新剧情 · '+newest.map(storyName).join('、'):
      list.length?'可续读 · '+list.map(storyName).join('、'):'入宫志向 · '+(MAIN_LINES[s.mainLine?.id]?.name||'未记');
    return '<section class="sec scroll-notice"><button type="button" class="itemrow" onclick="FanScrollUI.open()" aria-haspopup="dialog">'+
      '<span>命途与绘卷'+(unread(s)?' <i class="festival-unread" aria-label="未读"></i>':'')+'</span><span class="go">翻阅 ›</span></button>'+
      '<div class="sheet-note">'+text(note)+'</div>'+
      (endings.length?'<div class="scroll-ready">此生可落幕 · '+text(endings.map(id=>LifeEndings.routes[id].label).join('、'))+'</div>':'')+'</section>';
  }
  function oldChapters(s){
    const list=[];
    for(const key of ['destinyBook','fanScroll']){
      const chapters=s.mainLine?.[key]?.chapters;
      for(const [n,c] of Object.entries(chapters||{})){
        if(!c||!(c.opening||c.lines?.length||c.dialogue?.length||c.ending||c.memory?.result||c.done))continue;
        list.push({c,label:(key==='fanScroll'?'旧本':'旧卷')+' · 第 '+n+' 章'});
      }
    }
    return list;
  }
  function present(s,r){
    const i=DestinyScenes.stories(s).indexOf(r),why=DestinyScenes.suspended(s,r);
    const resume=r.status==='playing',part=resume?'续读 · 第 '+(r.scenes.length+1)+' 场':'翻开此卷';
    const left=DestinyScenes.remaining(s,r);
    return '<article class="scroll-now"><div class="fan-scroll-progress"><h3>'+text(storyName(r))+'</h3><span>'+
      text(npcLifeName(r.who,s))+'</span></div><p>'+text(r.cause)+'</p>'+
      (resume&&r.scenes.length?empty('前情 · '+r.scenes.at(-1).result):'')+
      (why?empty(why):'<button type="button" class="btn btn-primary btn-paper" onclick="FanScrollUI.begin('+i+')">'+part+'</button>')+
      '<div class="scroll-links">'+(left!=null?'<small>尚余 '+left+' 旬</small>':'')+
      (resume?'<button type="button" onclick="FanScrollUI.replay('+i+')">回看前情</button>':'')+
      (!r.returnOffice?'<button type="button" onclick="FanScrollUI.skip('+i+')">就此略过</button>':'')+'</div></article>';
  }
  function directory(s=state){
    const ml=s.mainLine,def=MAIN_LINES[ml?.id],stories=DestinyScenes.stories(s);
    const current=DestinyScenes.available(s).reverse();
    const done=stories.filter(r=>r.status==='done').reverse();
    const past=stories.filter(r=>r.status==='closed'&&(r.scenes.length||r.current?.lines?.length)).reverse();
    const older=oldChapters(s);
    const aspiration='<div class="fan-scroll-progress"><strong>入宫志向 · '+text(def?.name||'旧档未记')+'</strong><span>入宫'+text(LifeEndings.tenure(s))+'</span></div>';
    const wish=def?fold('当年所愿',empty(def.wish)+(ml.openingBuff?empty(ml.openingBuff):'')+empty('长赐 · '+def.longBuff)):'';
    const archive=(list,closed)=>list.map(r=>row(storyName(r)+' · '+(r.scenes.at(-1)?.speaker||r.who),
      closed?r.reason||'未续':r.scenes.length+' 场','FanScrollUI.replay('+stories.indexOf(r)+')')).join('');
    const oldHtml=older.map(({c,label},i)=>row(label,c.done?'重温':'回看','FanScrollUI.legacy('+i+')')).join('');
    const ready=LifeEndings.available(s),route=id=>LifeEndings.routes[id];
    const endings=ready.map(id=>'<div class="scroll-ending"><strong>'+text(route(id).label)+'</strong>'+
      empty(route(id).hint)+'<button type="button" class="btn btn-paper" onclick="ButterflyChronicle.requestEnd(\''+id+'\')">就此落幕</button></div>').join('');
    const further=LifeEndings.voluntary.filter(id=>!ready.includes(id)).map(id=>'<div class="scroll-condition"><strong>'+
      text(route(id).label)+'</strong>'+empty(route(id).hint)+'</div>').join('');
    const prior=ml?.finished||ml?.legacyFinished?empty('旧章已圆满'+(ml.cloudEnding?' · '+ml.cloudEnding:'')):'';
    return aspiration+wish+
      '<section class="scroll-present">'+heading('眼前故事')+(current.map(r=>present(s,r)).join('')||empty('此刻没有待续的故事。'))+'</section>'+
      '<section class="scroll-endings">'+heading('人生结局')+(endings||empty('尚无可落幕的结局。'))+
      (ready.length?'<button type="button" class="btn btn-line" onclick="FanScrollUI.close()">继续游玩</button>':'')+
      fold('其余际遇',further)+UI.heqinDestinyHtml()+'</section>'+
      '<section class="scroll-finished">'+heading('已完成的故事 · '+done.length)+(archive(done,false)||empty('尚无已完成的故事。'))+
      (past.length?fold('未竟的故事',archive(past,true)):'')+
      (oldHtml||prior?fold('旧章留存',prior+oldHtml):'')+'</section>';
  }
  function bubble(kind,t,who){
    if(!t)return '';
    if(kind==='narr')return '<div class="bubble narr fan-scene-narr">'+text(t)+'</div>';
    return '<div class="msg '+kind+'"><div class="mcol"><div class="mwho">'+text(who)+'</div><div class="bubble '+kind+'">'+text(t)+'</div></div></div>';
  }
  function transcript(c){
    const me=state.protagonist.name||'你';
    const lines=(Array.isArray(c.lines)?c.lines:[]).map(x=>bubble(x.who==='me'?'me':x.who==='npc'?'npc':'narr',x.text,
      x.who==='me'?me:x.display||x.name)).join('');
    const old=(Array.isArray(c.dialogue)?c.dialogue:[]).map(x=>bubble('me',x.player,me)+bubble('npc',x.reply,x.speaker)+bubble('narr',x.narr)).join('');
    return '<div class="fan-fixed-chat" role="log" aria-label="剧情对白">'+bubble('narr',c.opening)+lines+old+
      (c.quote?empty('所择 · '+c.decision):'')+bubble('narr',c.result||c.ending||c.memory?.result)+
      (Array.isArray(c.extra)&&c.extra.length?empty(c.extra.join('　')):'')+'</div>';
  }
  function render(html){
    title().textContent=view?'剧情对话':'绘卷';
    document.getElementById('fanScrollBack').hidden=!view;
    dialog().classList.toggle('fan-scroll-scene',!!view);
    body().innerHTML=UI.markHtml(html);
    title().focus({preventScroll:true});body().scrollTop=0;
  }
  function open(){
    if(!state||phase!=='FOCUS_SELECT'||state.butterflyEnd||state.heqinFinale||state.tutorialOpening||state.layoutReveal)return;
    if(document.getElementById('sheet')?.classList.contains('on'))UI.closeSheet();
    if(phase!=='FOCUS_SELECT'||Game._questOpen)return;
    owner=state;view=null;
    DestinyScenes.refresh(state);LifeEndings.sync(state);
    const fresh=unread(state);
    DestinyScenes.read(state);LifeEndings.read(state);
    render(directory());UI.openNativePopup(dialog());
    UI.syncFestivalBadge();
    if(fresh)saveActionProgress();
  }
  function close(){if(dialog()?.open)UI.closeNativePopup(dialog())}
  function back(){
    if(!shown())return;
    view=null;render(directory());
  }
  function replay(i){
    if(!shown()||view)return;
    const r=DestinyScenes.stories(owner)[i];
    if(!r)return;
    view=r;
    const scenes=r.current?[...r.scenes,r.current]:r.scenes;
    render(heading(storyName(r))+empty(r.cause)+scenes.map((c,j)=>heading('第 '+(j+1)+' 场')+
      (c.date?empty(c.date):'')+transcript(c)).join('')+(r.reason?empty(r.reason):''));
  }
  function legacy(i){
    if(!shown()||view)return;
    const old=oldChapters(owner)[i];if(!old)return;
    view=old;render(heading(old.label)+transcript(old.c));
  }
  function skip(i){
    if(!shown()||view)return;
    const r=DestinyScenes.stories(owner)[i];
    if(!r||!confirm('略过「'+storyName(r)+'」？已经做过的选择仍作数，往后无法再接着演。'))return;
    if(!shown()||!DestinyScenes.skip(state,r))return;
    saveActionProgress();UI.syncFestivalBadge();back();
  }
  function start(s,r){
    const d=DestinyScenes.open(s,r);
    if(!d)return false;
    Game._lastAdj=null;Game._lastPlot=null;Game._pendingScheme=null;Game._lastFocus='绘卷·'+d.title;
    Game.openScene({eventSource:d.title,narrative:'',scene:{state:'ongoing',who:d.who,when:fmtTime(),where:d.where,parts:[]}},
      {localOpening:true,destiny:d});
    saveActionProgress(false,true);
    // 玩家主动翻开有过自由交谈的续场或旧档时接续实录。回看、只读档和纯点选均不发起请求。
    if(sceneCtx?.destiny===d&&DestinyScenes.actionPlan(s,d)===null)void Game.playDestiny();
    return true;
  }
  function begin(i){
    if(!shown()||view)return;
    const s=owner,r=DestinyScenes.stories(s)[i];
    if(!DestinyScenes.playable(s,r))return;
    dialog().addEventListener('close',()=>{
      if(state!==s||owner!==s||phase!=='FOCUS_SELECT'||Game._questOpen||dialog().open)return;
      start(s,r);
    },{once:true});
    close();
  }
  function continueStory(r,ctx){
    if(state!==owner||sceneCtx!==ctx||ctx.destiny?.r!==r||phase!=='RESOLVING'||lastRequest)return;
    if(!start(state,r))Game.sceneDone();
  }
  return {open,close,back,begin,continueStory,replay,legacy,skip,unread,directory,palace};
})();
