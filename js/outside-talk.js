/* 同一扇家书窗、同一套交谈气泡。对局外只暂存这一封草稿或这一场对话。 */
const OutsideTalk=(()=>{
  const O=OutsidePalace;
  let draft=null;
  const valid=s=>!!s&&s.owner===state&&s.epoch===runEpoch&&s.turn===(state?.turn||0);
  const stamp=()=>({owner:state,epoch:runEpoch,turn:state.turn||0});
  const idFrom=form=>O.isFriend(form.dataset.contact)?form.dataset.contact:Number(form.dataset.contact);
  const sheet=id=>O.isFriend(id)?'宫外故交':'亲眷详情';
  const mailTitle=m=>m.stage==='undelivered'?'递信回报':m.via==='face'&&m.sent===m.received?'当面所托':
    m.romance||O.isFriend(m.contact)?'宫外来信':'家中来信';
  function reset(){
    draft?.controller?.abort();
    draft?.unlock?.();
    draft=null;
    sceneCtx?.outside?.controller?.abort();
  }
  function prepare(form,id){
    const h=state.familyHouse,p=O.person(h,id),city=O.isFriend(id);
    if(!p||!O.canWrite(h,id)||!['known','private'].includes(O.reach(h,id)))return false;
    const q=O.question(h,id);
    draft={...stamp(),id,p,q:q?.ask.status==='sent'?null:q};
    form.dataset.contact=id;
    const {route,request,letter}=form.elements;
    const secret=O.reach(h,id)==='private';
    route.options[0].disabled=route.options[0].hidden=secret;
    route.options[0].textContent=fastPace(state)?'按章递信':'按章递信 · 每月下旬';
    const via=O.intermediary(h,id);
    route.options[1].textContent=via?'私递 · 经'+via.role+'的门路':'托人私递';
    route.value=secret?'secret':'official';
    for(const option of request.options){
      const key=option.value;
      option.hidden=option.disabled=key==='remit'?draft.q?.ask.kind!=='funds':!O.mode(key)&&(city||h.customFamilyV===1);
      if(key==='letter')option.textContent=draft.q?'回信 · 可婉拒或暂缓':city?'叙话':'只写家书';
      if(key==='errand')option.textContent='另托一事 · '+FAMILY_LETTER_COST+' 精力';
      if(key==='gift')option.textContent='请家中捎违禁物';
    }
    request.value='letter';
    letter.placeholder=draft.q?'写下你的答复，也可以再问清楚':city?'写下想托人转达的话':'写下想对家里说的话';
    $('#familyComposeTitle').textContent='致'+O.label(p);
    update(form);
    return true;
  }
  function replyId(request){
    return request==='letter'||request==='remit'?draft?.q?.id||'':'';
  }
  function active(form){
    return valid(draft)&&draft.id===idFrom(form)&&draft.p===O.person(state.familyHouse,draft.id);
  }
  function update(form){
    const {route,request}=form.elements,kind=request.value,reply=replyId(kind);
    const why=active(form)?familyMailBlocked(route.value,kind,draft.id,reply):'收信人有变，请重新打开这一封信。';
    const excerpt=$('#familyReplyTo');
    excerpt.hidden=!reply;
    excerpt.textContent=reply?'对方问起「'+draft.q.ask.title+'」\n'+draft.q.reply:'';
    $('#familyDecline').hidden=!reply||kind!=='letter';
    $('#familyComposeStatus').textContent=why||(
      kind==='errand'?O.errandHint(draft.id,route.value):
      kind==='remit'?'递出即扣 5 两，未送达会退还。':
      reply&&draft.q.ask.kind==='funds'?'接济须选「随信寄五两」，仅口头答应不扣银。':
      kind==='letter'?'下旬看回音；要托事请改选「另托一事」。':'');
    $('#familyComposeSend').disabled=!!why||!!form.dataset.busy;
  }
  async function generate(c,words,signal,lines){
    const lane=c.face?'story':'other';
    const messages=O.messages(c,words,lines);
    const request=async correction=>{
      const inkAction=storyInk(lane);
      if(typeof Trial!=='undefined'&&Trial.scope&&Trial.usesInk(loadSettings(),lane)&&!inkAction)
        throw Object.assign(new Error('笔墨回执未能建立。'),{inkInit:true});
      const prompt=correction?[...messages.slice(0,-1),{role:'system',content:correction},messages.at(-1)]:messages;
      // 亲眷也未必知道宫中隐情。两次均只用原人物资料和实际来往。
      const raw=await callModel('',{modelLane:lane,expect:'outsideReply',privateLife:true,
        messages:prompt,inkAction,signal,noRetry:true,noStream:true,maxTokens:c.request==='errand'||c.canWait?1200:780,timeoutMs:30000});
      return {raw,inkAction};
    };
    const first=await request();
    if(signal.aborted)return first;
    try{O.validate(c,parseModelObject(first.raw).p)}
    catch(error){
      if(error.outsideField!=='finish.text')throw error;
      // 这里只纠正缺失的回话正文；选定的结果仍由模型理解原场景，并完整重新裁定。
      return request('上次结构化回复选择了 waiting，却没有合法的 finish.text。请完整重新生成一个 JSON。若确需等待，finish.text 必须写实际次旬回话（240字以内），有具体 outcome 和 action；不能核实就写清未成，仍无法合理预定回话则本次选 failed 或 refused。不要自行补造事实。');
    }
    return first;
  }
  function failure(error){
    const stage=error.outsideField?'回话字段 '+error.outsideField:error.truncated?'输出截断':error.empty?'空正文':error.invalidJson?'格式不完整':error.timeout?'请求超时':error.trialError?'笔墨服务':error.missingReceipt?'缺少回执':'回话失败';
    console.warn('[宫外回话] '+stage);
    return error.noKey?'请先在设置里接入接口或选择笔墨。':error.inkInit||error.missingReceipt?
      '未取得笔墨回执，请重试。':'这次没收到完整的回话，请重试。';
  }
  async function send(form){
    const d=draft,modal=$('#familyCompose');
    if(!active(form)||!modal.open||phase!=='FOCUS_SELECT'||form.dataset.busy)return;
    const {letter,route,request}=form.elements;
    const text=letter.value.trim(),via=route.value,kind=request.value,reply=replyId(kind);
    const reason=familyMailBlocked(via,kind,d.id,reply);
    const status=$('#familyComposeStatus');
    if(reason||!text||text.length>800){status.textContent=reason||'请写一封八百字以内的信。';return}
    const c=O.context(d.id,via,kind,d.p,reply);
    const job=Game.startFamilyRequest(form,d),{controller}=job;
    const live=()=>draft===d&&active(form)&&job.live();
    status.textContent=via==='official'?'宫门正在审阅书信…':'正在安排递信…';
    let receipt,mail;
    try{
      receipt=await generate(c,text,controller.signal);
      if(!live())return;
      const r=O.validate(c,parseModelObject(receipt.raw).p);
      ensureXunBook();
      mail=withDeltas(()=>O.post(c,text,r));
      if(!mail)status.textContent=familyMailBlocked(via,kind,d.id,reply)||'递信门路有变，未寄出。草稿仍在。';
    }catch(error){
      if(live())status.textContent=failure(error)+'草稿仍在。';
    }finally{
      job.release();
    }
    if(!mail)return;
    draft=null;
    Game.finishFamilyMail(d.id,via,!!mail.rejected);
    if(saveActionProgress()&&receipt.inkAction)void settleTrialInk(receipt.inkAction,receipt.raw);
  }
  // 行事、旬报、家谱都取同一封原信。只显示已经抵达的内容。
  const arg=id=>O.isFriend(id)?"'"+id+"'":Number.isInteger(id)?String(id):'null';
  function visible(h,m){
    if(!m?.outside)return !!h.people[m.contact]&&!m.rejected&&!m.read;
    if(m.rejected||m.ask?.status==='sent')return false;
    if(O.activeAsk(m)&&h.mail.some(x=>x.replyTo===m.id&&x.arrived&&!x.read))return false;
    return !m.read||O.activeAsk(m)||O.ongoing(m);
  }
  function status(m){
    if(m.rejected)return '宫门退回';
    if(m.stage==='undelivered')return '未送达';
    if(O.ongoing(m))return (m.stage==='waiting'?'在办 · ':'')+familyReplyLabel(m.due);
    return ({open:'待你答复',later:'你已暂缓',sent:'回信在途',agree:'你已答复',decline:'你已婉拒'})[m.ask?.status]||
      ({done:'已办成',refused:'对方婉拒',failed:'未办成'})[m.stage]||(m.read?'已读':'待拆阅');
  }
  function ledger(m,row){
    if(m.romance)return RomanceTalk.mailRow(m,row);
    const h=state.familyHouse,p=O.person(h,m.contact),i=h.mail.indexOf(m);
    const title=m.stage==='undelivered'?'递信回报':(m.arrived?'':'致')+O.label(p)+
      (m.ask?' · '+m.ask.title:m.stage==='waiting'?' · 所托之事':m.arrived?'来信':'');
    return row(title,status(m),m.arrived?'Game.readFamilyMail('+i+')':
      "UI.goSheet('"+sheet(m.contact)+"',"+arg(m.contact)+")");
  }
  function tag(id,fallback=''){
    const h=state.familyHouse;
    const m=h.mail.find(x=>x.contact===id&&O.ongoing(x))||O.question(h,id)||
      h.mail.find(x=>x.contact===id&&x.arrived&&!x.read&&!x.rejected);
    return m?status(m):fallback;
  }
  function friends(h){
    return Object.keys(h.friends||{}).filter(O.isFriend).map(id=>{
      const p=O.person(h,id);
      return !p?'':'<button type="button" class="itemrow" onclick="UI.goSheet(\'宫外故交\','+arg(id)+')"><span>'+
        esc(O.label(p))+(p.name?' <em>'+esc(p.role)+'</em>':'')+'</span><span class="cnt">'+
        esc(tag(id,p.mailAllowed?'可私递':'只宜面谈'))+'</span><span class="go">详情 ›</span></button>';
    }).join('');
  }
  function answer(i){
    const h=state?.familyHouse,m=h?.mail?.[i],id=m?.contact;
    if(phase!=='FOCUS_SELECT'||!m?.arrived||!O.canWrite(h,id)||!['known','private'].includes(O.reach(h,id)))return;
    if(Game._shownPalaceNews)Game._dismissPalaceNews();
    UI.openSheet(sheet(id),null,id);
    Game.openFamilyCompose(id);
  }
  const note=text=>text?'<p class="sheet-note family-letter-text">'+esc(text)+'</p>':'';
  function content(m){
    const h=state.familyHouse,p=O.person(h,m.contact);
    const from=m.stage==='undelivered'?'递信回报':m.romance?Romance.label(state,m.contact):p?O.display(p):'原信';
    const summary=m.ask?m.ask.title+' · '+status(m):m.stage!=='reply'?status(m):'';
    return '<div class="sec family-note"><div class="sec-cap">'+esc(from)+'</div>'+
      (m.progress&&m.progress!==m.reply?note('先前的回话 · '+m.progress):'')+
      note(m.reply)+note(summary)+note((m.notes||[]).join(' · '))+'</div>';
  }
  function incoming(i){
    const h=state.familyHouse,m=h.mail[i],id=m.contact;
    if(m.romance)return content(m)+RomanceTalk.mailReply(m);
    const reply=O.canWrite(h,id)&&['known','private'].includes(O.reach(h,id))&&!O.ongoing(m)&&
      !h.mail.some(x=>x.contact===id&&O.ongoing(x))&&phase==='FOCUS_SELECT'&&!cityTripActive(state);
    return content(m)+(reply?'<button type="button" class="btn btn-primary" onclick="OutsideTalk.answer('+Number(i)+')">回信</button>':'');
  }
  function archive(id){
    const h=state.familyHouse;
    return h.mail.filter(m=>m.contact===id).reverse().map(m=>{
      const i=h.mail.indexOf(m);
      if(!m.rejected&&m.arrived&&!m.read)return '<button type="button" class="itemrow" onclick="Game.readFamilyMail('+i+
        ')"><span>'+esc(mailTitle(m))+'</span><span class="go">拆阅 ›</span></button>';
      const via=({secret:'私递',official:'按章',incoming:'来信',face:'当面'})[m.via]||'家书';
      const at=turnDateLabel(m.sent??m.received);
      return UI.destinyFold(esc([at,via,status(m)].filter(Boolean).join(' · ')),
        note(m.text)+(m.arrived?content(m):''));
    }).join('');
  }
  function controls(id){
    const h=state.familyHouse,q=O.question(h,id);
    const waiting=h.mail.some(m=>m.contact===id&&O.ongoing(m));
    if(cityTripActive(state)){
      if(!O.isFriend(id)&&Game._place==='family')return meetButton(id,'btn btn-primary');
      return note('你回宫后才可递信。');
    }
    if(waiting)return '';
    if(!O.canWrite(h,id))return note(O.isCity(id)?'对方尚未同意通书，你可以去'+PLACES[id].name+'再谈。':'你眼下无法与这位亲眷通书。');
    const title=q?'回信':O.isFriend(id)?'托人递信':'写家书';
    return (q&&q.read?note(q.ask.title+' · '+status(q)):'')+
      '<button type="button" class="btn btn-primary" onclick="Game.openFamilyCompose('+arg(id)+')" '+
      (phase!=='FOCUS_SELECT'?'disabled':'')+'>'+title+'</button>';
  }
  function friendDetail(id){
    const h=state.familyHouse,p=O.person(h,id);
    if(!p)return '';
    const info=O.profile(h,id);
    const tie=O.isCity(id)?'相识于'+PLACES[id].name:'由亲眷引见 · 只通书';
    return '<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button><div class="sec family-note"><div class="sec-cap">'+
      esc(O.display(p))+'</div>'+note(tie+' · 好感 '+O.bond(p))+
      note(info.situation+'。'+info.goal+'。')+note(info.limit+'。')+'</div>'+controls(id)+archive(id);
  }
  function meetButton(id,cls='place-act outside-meet'){
    const p=O.person(state.familyHouse,id),reason=O.meetReason(id,Game._place);
    const label=O.isCity(id)?'与'+(p?p.name:O.places[id].role)+'说话':'当面说话';
    const hint=reason||'精力 '+O.cost(id);
    return '<button type="button" class="'+cls+'" onclick="OutsideTalk.start('+arg(id)+')" '+
      (reason?'disabled':'')+'><span>'+esc(label)+'</span> <span class="pa-cost">'+esc(hint)+'</span></button>';
  }
  function placeAction(id){
    if(!state?.familyHouse||!cityTripActive(state)||state.pregnancy||courtDetained())return '';
    if(O.isCity(id))return meetButton(id);
    if(id!=='family'||!familyResidenceAvailable(state))return '';
    return '<button type="button" class="place-act outside-meet" onclick="UI.openSheet(\'回府家事\')"><span>找亲眷说话</span>'+
      '<span class="pa-cost">精力 '+O.cost(0)+'</span></button>';
  }
  function start(id){
    if(phase!=='FOCUS_SELECT')return;
    const reason=O.meetReason(id,Game._place);
    if(reason){toast(reason);return}
    const old=O.person(state.familyHouse,id),p=old||O.makeGuest(id);
    const place=PLACES[Game._place].name,who=O.display(p);
    const session={...stamp(),id,p,charged:false,busy:false};
    UI.closeSheet();
    sceneWhoHint=null;
    sceneCtx={outside:session,standalone:true,logged:true,who,cast:[who],lines:[],meta:{}};
    Game.setChatBg(place);
    Game.setChatSpeaker(who);
    $('#chatBody').innerHTML='';
    Game.sceneMeta({when:fmtTime(),where:place},[],true);
    if(O.isCity(id)&&!old){
      const greeting=O.places[id].greeting;
      Game.bubble('npc',who,greeting);
      sceneCtx.lines.push({who:'npc',text:greeting});
    }else{
      const q=O.question(state.familyHouse,id);
      Game.bubble('narr','','你在'+(O.isCity(id)?place:'家中')+'见到了'+O.label(p)+'。'+
        (q&&q.ask.status!=='sent'?'上回说起的「'+q.ask.title+'」，你也可以当面答复。':''));
    }
    $('#chatview').classList.add('on');
    UI.syncGlobalBar();
    Game.renderSceneOpts([]);
  }
  async function say(words){
    const ctx=sceneCtx,s=ctx?.outside;
    if(!valid(s)||s.busy||phase!=='EVENT_CHOICE'||!words||words.length>500)return;
    const reason=O.meetReason(s.id,Game._place,s.charged);
    if(reason){toast(reason);return}
    const q=O.question(state.familyHouse,s.id);
    const c=O.context(s.id,'face','letter',s.p,q?.id);
    s.error='';s.busy=true;s.draft=words;
    const controller=s.controller=new AbortController();
    const live=()=>valid(s)&&ctx===sceneCtx&&phase==='RESOLVING'&&!controller.signal.aborted;
    phase='RESOLVING';
    const delivery=Game.beginPlayerDelivery(s,words);Game.chatBusy(true);
    let accepted;
    try{
      const receipt=await generate(c,words,controller.signal,ctx.lines);
      if(!live())return;
      const r=O.validate(c,parseModelObject(receipt.raw).p);
      if(!s.charged)ensureXunBook();
      const notes=withDeltas(()=>O.meet(c,words,r,!s.charged));
      if(!notes){s.error='此时不便相谈，未记下这番话。';return}
      if(!s.charged)logXunAction('宫外 · 与'+O.label(s.p)+'说话');
      s.charged=true;s.draft='';accepted=receipt;
      ctx.lines.push({who:'me',text:words},{who:'npc',text:r.text,act:r.act});
      Game.finishPlayerDelivery(s,delivery,true);
      Game.bubble('npc',ctx.who,'',[...(r.act?[{act:r.act}]:[]),{text:r.text}],[]);
      if(notes.length)Game.bubble('sys','',notes.join(' · '));
      syncActionState();UI.updateStatusbar();
    }catch(error){
      if(live())s.error=accepted?'你们已经谈过，此处未能显示全。':failure(error);
    }finally{
      if(live()){
        if(!accepted)Game.finishPlayerDelivery(s,delivery,false);
        s.busy=false;s.controller=null;
        Game.renderSceneOpts([]);
        if(accepted&&saveActionProgress(false,true)&&accepted.inkAction)void settleTrialInk(accepted.inkAction,accepted.raw);
        Game.scrollChatEnd();
      }
    }
  }
  function finish(){
    if(!valid(sceneCtx?.outside)||phase!=='EVENT_CHOICE')return;
    sceneCtx=null;currentEvent=null;phase='FOCUS_SELECT';
    $('#chatview').classList.remove('on');$('#chatBg').classList.remove('on');
    UI.syncGlobalBar();
    syncActionState();saveActionProgress();
    if(cityTripActive(state))Game.openCity();
  }
  return {reset,idFrom,sheet,mailTitle,prepare,update,send,active,visible,status,ledger,tag,friends,
    answer,incoming,archive,controls,friendDetail,placeAction,start,say,finish};
})();
