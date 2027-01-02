/* 共用宫谱、地图、邀帖、家书窗和气泡。瞬时草稿、控制器与场景凭据不入存档。 */
const RomanceTalk=(()=>{
  const R=Romance,K=RomanceRisk,M=RomanceModel;
  const note=text=>text?'<div class="sheet-note">'+esc(text)+'</div>':'';
  const idle=()=>phase==='FOCUS_SELECT';
  const stamp=()=>({owner:state,turn:state.turn,epoch:runEpoch});
  const valid=x=>x&&x.owner===state&&x.epoch===runEpoch&&x.turn===state.turn;
  const date=turn=>turnDateLabel(turn)||'第'+xunNoOf(turn)+'旬';
  const name=id=>R.label(state,id);
  const tag=id=>R.unread(state,id)?'待拆阅':R.labels[R.person(state,id).stage];
  const people=()=>R.directory(state);
  const aid=id=>"UI.goSheet('NPC详情','"+id+"')";
  const unavailable=id=>R.contactReason(state,id);
  const rejected='你还没有得到确切的答复，请重试。';
  let draft=null,reviewing=null,opening=null;
  function reset(){
    draft?.controller?.abort();draft?.unlock?.();draft=null;
    sceneCtx?.romance?.controller?.abort();
    reviewing?.controller.abort();reviewing=null;
    if(opening){opening.controller.abort();opening=null;UI.hideBusy()}
  }
  // 一次接触、交物或知情处置必须先落入当前档才算生效。自动档副本单独失败不重放。
  function persist(change,focus='',failed){
    const s=state,x=sceneCtx?.romance,session=x?.session,prior=session?.binding;
    const index=x?.item?s.inventory.indexOf(x.item):-1;
    const before=JSON.stringify(s);
    try{
      const result=change();
      if(!result&&JSON.stringify(s)===before)return false;
      if(result){
        if(focus)logXunAction(focus);
        syncActionState(false);
        if(saveActionProgress(false,phase==='RESOLVING'?'dialogueClosed':true,true))return result;
      }
    }catch(e){console.warn('[私下往来] 结算未完成',e)}
    // 原地恢复这个档的内容，同时让尚未发送成功的草稿重新指向原件。
    const saved=JSON.parse(before);
    for(const key of Object.keys(s))if(!Object.hasOwn(saved,key))delete s[key];
    Object.assign(s,saved);
    if(session){
      session.binding=prior;session.p=R.person(s,session.id);
      session.meeting=session.p.meetings.at(-1);
      if(session.visit)session.visit=SocialVisits.get(s,session.visit.id);
    }
    if(index>=0)x.item=s.inventory[index];
    if(x?.trace)x.trace=K.find(s,x.trace.id);
    if(draft)draft.p=R.person(s,draft.id);
    failed?.();
    toast('你这次的往来未能保存，已恢复原状。请检查存储空间后再试。',4200);
    return false;
  }
  function registry(){
    if(!R.adult(state))return '';
    const rows=people().map(id=>{
      const p=R.person(state,id);
      return '<button class="npcrow" data-romance-id="'+id+'" onclick="'+aid(id)+'">'+avatarHtml(id,'nr-av')+
        '<span class="nr-main"><span class="nr-name">'+esc(p.name)+'</span><span class="nr-role">'+esc(p.rank)+'</span></span>'+
        '<span class="nr-depth">'+esc(R.dead(state,id)?'已故':unavailable(id)?'暂别':OutsideTalk.tag(id,tag(id)))+'</span></button>';
    }).join('');
    return '<details class="libgroup npcgroup" data-romance-registry'+(rows?' open':'')+'><summary>宗室与宿卫（'+people().length+'）</summary>'+
      (rows||note('可于御花园、曲水亭或宫宴结识王爷；可于宫门、御花园、马球场或持牌出宫时结识侍卫。'))+
      note('相识后可在此看近况、递信或相约；若有风声问话，可在「布局 · 暗流账」说明。')+'</details>';
  }
  function controls(id){
    const why=unavailable(id);
    const letter=R.unread(state,id);
    const read=letter?'<button type="button" class="itemrow" onclick="Game.readFamilyMail('+state.familyHouse.mail.indexOf(letter)+')"><span>你有一封未拆的回信</span><span class="go">拆阅 ›</span></button>':'';
    if(why||letter)return read+note(why);
    const mail=R.mailReason(state,id),invite=R.visitReason(state,id);
    const places=Object.keys(R.places).filter(k=>k!=='feast'&&k!=='garden'&&k!=='qushui'&&!R.meetingReason(state,id,k)).map(k=>R.places[k]);
    const strolls=['garden','qushui'].filter(k=>!R.meetingReason(state,id,k)).map(k=>R.places[k]);
    const here=(places.length?'你本旬可去'+places.join('、')+'找他。':'')+
      (strolls.length?'本旬在'+strolls.join('、')+'闲逛时，你可能遇见他。':'');
    const v=SocialVisits.pending(state).find(x=>x.who===id);
    const btn=(text,type,blocked)=>'<button type="button" class="btn btn-line" data-private="'+type+'" onclick="RomanceTalk.compose(\''+id+'\',\''+type+'\')" '+
      (blocked||!idle()?'disabled':'')+'>'+text+'</button>';
    return read+note(here)+'<div class="setbtns">'+btn('托人递信','letter',mail)+(v?
      '<button class="btn btn-line" onclick="UI.goSheet(\'待办详情\',\''+v.id+'\')">查看约帖</button>':
      btn('递帖私约','invite',invite))+'</div>'+note(mail)+(!v&&invite?note(invite):'');
  }
  function timeline(id,full=false){
    if(!R.met(state,id))return '';
    const p=R.person(state,id),byTurn=new Map();
    const add=(turn,text,source='亲见')=>{
      if(!Number.isFinite(turn)||!text)return;
      const entries=byTurn.get(turn)||[];entries.push({source,sources:[source],text});byTurn.set(turn,entries);
    };
    add(p.first.turn,'你在'+R.places[p.first.place]+'与他相识。'+(p.first.greeting?'他当时说「'+p.first.greeting+'」。':''));
    for(const m of p.memories){
      if(m.place==='letter')continue; // 未拆的回信不进入人物见闻
      add(m.turn,'在'+R.places[m.place]+'，你说「'+m.words+'」。'+(m.act?m.act+'。':'')+'他答「'+m.say+'」。'+
        (m.name?(({give:'你交出了',accept:'你收下了',return:'你收回了'})[m.gift]||'物件')+'「'+m.name+'」。':''));
    }
    const last=!R.unread(state,id)&&p.lastAppointment;
    if(last)add(last.turn,({missed:'你未能赴约。',cancelled:'你们的约定已取消。',declined:'你婉辞了邀约。',booked:'你应下了邀约。',attended:'你们如约见面了。'})[last.status],'约帖');
    const turns=[...byTurn.keys()].sort((a,b)=>b-a);
    const rows=(full?turns:turns.filter(t=>t>=state.turn-11)).map(turn=>({time:date(turn),entries:byTurn.get(turn)}));
    return UI.npcTimelineRowsHtml(rows)+(rows.length?'':note('近日暂无已知往来。'))+OutsideTalk.archive(id);
  }
  function detail(id){
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回人物谱</button>';
    if(!R.met(state,id))return back;
    const p=R.person(state,id),unread=R.unread(state,id);
    const row=(k,v)=>'<div class="rowline"><span class="rk">'+esc(k)+'</span><span class="rv">'+esc(v)+'</span></div>';
    const fold=(k,title,body)=>UI.npcProfileSection(id,k,title,body);
    const profile={traits:'性情',origin:'身世',stance:'立场',goal:'牵挂',ties:'交游'};
    const known=Object.keys(profile).map(k=>{
      const heard=p.memories.findLast(m=>m.reveal===k&&(m.place!=='letter'||state.familyHouse.mail.some(x=>x.id===m.key&&x.read)));
      return row(profile[k],heard?(heard.place==='letter'?'你读到他写道「':'你听他说「')+heard.say+'」':'尚不清楚');
    }).join('');
    const first='你在'+date(p.first.turn)+'的'+R.places[p.first.place]+'与他相识。';
    const last=!unread&&p.lastAppointment;
    const lastNote=last?note(date(last.turn)+' · '+({missed:'你未能赴约。',cancelled:'你们的约定已取消。',declined:'你婉辞了邀约。',booked:'你应下了邀约。',attended:'你们如约见面了。'})[last.status]):'';
    const boundary=p.boundary&&!unread?note((p.boundary.by==='both'?'你们都':p.boundary.by==='you'?'你':'他')+'已表明界限。你可以暂缓来往，日后谈清再作打算。'):'';
    const bond={tag:tag(id),cls:['friend','confidant','mutual','secret'].includes(p.stage)?'p-good':p.boundary?'p-bad':'p-mid',num:null,label:'关系'};
    const overview='<div class="npc-metrics with-bond"><div class="rowline"><span class="rk">关系</span><span class="rv npc-detail-bond">'+UI.relBadge(id,bond)+'</span></div></div>'+
      row('年龄',R.age(state,p)+' 岁')+known+row('当时职责',p.first.duty)+note(first);
    const link='<div class="npc-timeline-tools"><button type="button" class="minibtn" data-npc="'+escAttr(id)+'" onclick="UI.renderSheet(\'完整记录\',this.dataset.npc)">查看完整记录</button></div>';
    return back+'<div class="npcbody" data-guide-page="宗室宿卫">'+UI.npcProfilePortrait(id,p.rank,p.name,bond)+
      fold('overview','概况',overview)+controls(id)+fold('tastes','喜好',UI.npcTastesHtml(id))+
      fold('activity','他近来',link+timeline(id))+fold('mind','他对你',row('关系',tag(id))+row('相见',p.visits+' 次')+
        lastNote+boundary+note(unread?'你可以先拆阅他的回信。':p.mailAllowed?'你可托贴身侍女私递。':'你们尚未约好通书。'))+'</div>';
  }
  function invitations(){
    const rows=people().map(id=>{
      const why=R.visitReason(state,id),kind=R.venue(state,id);
      const hint=why||(SocialVisits.kinds[kind].where+' · 精力 '+INVITE_ENERGY);
      return '<button class="npcrow" data-private="invite" onclick="RomanceTalk.compose(\''+id+'\',\'invite\')" '+
        (why||!idle()?'disabled':'')+'><span class="nr-main"><span class="nr-name">'+esc(name(id))+'</span><span class="nr-role">'+esc(hint)+'</span></span></button>';
    }).join('');
    return rows?'<div class="sec" data-romance-invite><div class="sec-cap">私下相约</div>'+rows+'</div>':'';
  }
  function appointment(r){
    if(R.sealedPost(state,r))return note('你可先拆阅他的回信。');
    const title='你与'+name(r.who)+'之约 · '+(SocialVisits.kinds[r.kind]?.where||'');
    const base='<div class="sec"><div class="nd-nm">'+esc(title)+'</div>'+note('你只可在本旬、约定的地点与他相见。')+'</div>';
    if(!['offered','booked'].includes(r.status)||r.turn!==state.turn)return base+note('这张帖子已结，你无需再赴约。');
    const ready=SocialVisits.ready(state,r),off=!idle()||!ready?' disabled':'';
    const button=(fn,text,choice)=>'<button type="button" class="btn btn-line" onclick="SocialVisits.'+fn+'(\''+r.id+'\''+
      (choice===undefined?'':','+choice)+')"'+off+'>'+text+'</button>';
    const cancel='<button class="btn btn-line romance-cancel" onclick="RomanceTalk.cancel(\''+r.id+'\')"'+(idle()?'':' disabled')+'>撤回约定</button>';
    return '<div data-guide-page="私约">'+base+(ready?'':note('你们此刻不便赴约。'))+
      (r.status==='offered'
        ?'<div class="setbtns">'+button('answer','应约',true)+button('answer','婉辞',false)+'</div><div class="setbtns romance-sub">'+cancel+'</div>'
        :'<div class="setbtns romance-actions">'+button('attend','赴约')+cancel+'</div>')+'</div>';
  }
  function cancel(key){
    const r=SocialVisits.get(state,key);
    if(!idle()||!r?.private||R.sealedPost(state,r)||r.turn!==state.turn||!['offered','booked'].includes(r.status))return;
    if(persist(()=>{
      R.markVisit(state,r,'cancelled');
      return true;
    }))UI.renderSheet('待办详情',key,true);
  }
  function mailRow(m,row){
    return row(m.stage==='undelivered'?'递信回报':(m.arrived?'':'致')+name(m.contact)+(m.arrived?'来信':''),OutsideTalk.status(m),
      m.arrived?'Game.readFamilyMail('+state.familyHouse.mail.indexOf(m)+')':aid(m.contact));
  }
  function openPost(key){
    const post=SocialVisits.pending(state).find(r=>r.private&&r.from==='npc'&&r.id===key);
    if(!idle()||!post||R.sealedPost(state,post)||!R.validPost(state,post))return;
    if(Game._shownPalaceNews){
      Game._dismissPalaceNews();
      UI.openSheet('待办详情',null,key);
    }else UI.goSheet('待办详情',key);
  }
  function mailReply(m){
    const id=m.contact;
    const post=SocialVisits.pending(state).find(r=>r.private&&r.who===id&&r.from==='npc'&&r.source===m.id);
    const invitation=post?'<button class="btn btn-line" data-private-post="'+escAttr(post.id)+'" onclick="RomanceTalk.openPost(this.dataset.privatePost)">查看约帖</button>':'';
    return invitation+(!idle()||R.mailReason(state,id)?'':'<button class="btn btn-primary" onclick="RomanceTalk.compose(\''+id+'\',\'letter\')">回信</button>');
  }
  function escortHint(){
    const trip={...state,outsidePalace:'pass'};
    const market=['eastMarket','westMarket'].find(place=>R.ids.some(id=>!R.meetingReason(trip,id,place)));
    return market?note('持牌出宫时，当班侍卫会护送至'+R.places[market]+'，可在宫门或抵达后交谈（本旬一次）。'):'';
  }
  function meeting(place,cls='place-act'){
    if(place==='garden'||place==='qushui')return ''; // 由闲逛抽选
    if(!state?.romance||!R.adult(state))return '';
    const id=R.ids.find(id=>!R.meetingReason(state,id,place));
    if(!id)return '';
    const title=R.met(state,id)?'与'+name(id)+'说话':({feast:'向席外的王爷见礼',gate:'问当值侍卫',polo:'与值守侍卫说话',
      eastMarket:'向护送的侍卫道谢',westMarket:'向护送的侍卫道谢'})[place]||
      (R.cast[id].role==='guard'?'与巡园侍卫说话':'向'+R.cast[id].rank+'见礼');
    return '<button type="button" class="'+cls+'" data-romance-meet="'+place+'" onclick="RomanceTalk.start(\''+id+'\',\''+place+'\')">'+
      '<span>'+esc(title)+'</span>'+(R.cost(place)?'<span class="pa-cost">精力 '+R.cost(place)+'</span>':'')+'</button>';
  }

  function restoreForm(form){
    if(!form?.dataset?.romance)return;
    draft?.controller?.abort();draft?.unlock?.();draft=null;
    delete form.dataset.romance;delete form.dataset.contact;delete form.dataset.guidePage;
    form.elements.route.parentElement.hidden=false;
    form.elements.request.parentElement.hidden=false;
    form.querySelector('.family-compose-presets').hidden=false;
    form.elements.letter.setAttribute('aria-label','家书正文');
    $('#familyComposeSend').textContent='递出';
  }
  function compose(id,channel){
    if(!idle()||!R.met(state,id)||R.unread(state,id)||!['letter','invite'].includes(channel))return;
    const form=$('#familyComposeForm'),modal=$('#familyCompose');
    if(modal.open||form.dataset.busy)return;
    const letter=channel==='letter',why=letter?R.mailReason(state,id):R.visitReason(state,id);
    if(why){toast(why);return}
    if(Game._shownPalaceNews)Game._dismissPalaceNews();
    restoreForm(form);OutsideTalk.reset();form.reset();
    const place=R.venue(state,id);
    draft={...stamp(),id,channel,p:R.person(state,id),venue:place};
    form.dataset.romance=channel;form.dataset.contact=id;form.dataset.guidePage=letter?'私信':'私约';
    $('#familyReplyTo').hidden=$('#familyDecline').hidden=$('#familyPresetStatus').hidden=true;
    $('#familyComposeTitle').textContent=(letter?'私信 · ':'邀帖 · ')+name(id);
    form.elements.letter.placeholder=letter?'写下你想说的话':'写下你想相邀的缘由';
    form.elements.letter.setAttribute('aria-label',letter?'私信正文':'邀帖正文');
    form.elements.letter.value=letter?'':'不知你本旬得空时，可愿在'+SocialVisits.kinds[place].where+'见一面？';
    form.elements.route.parentElement.hidden=true;
    form.elements.request.parentElement.hidden=true;
    form.querySelector('.family-compose-presets').hidden=true;
    $('#familyComposeSend').disabled=false;
    $('#familyComposeSend').textContent=letter?'托人私递':'递帖';
    $('#familyComposeStatus').textContent=letter?'你托贴身侍女私递，下一旬看回音。递信人会知道收信人。':
      '你邀他在'+SocialVisits.kinds[place].where+'相见。应允或婉拒都占本旬一帖，耗 '+INVITE_ENERGY+' 精力。';
    UI.openNativePopup(modal);
  }
  async function send(form){
    const d=draft,modal=$('#familyCompose'),status=$('#familyComposeStatus');
    if(!idle()||!valid(d)||form.dataset.busy||!modal.open||d.id!==form.dataset.contact||d.channel!==form.dataset.romance)return;
    const c=R.context(state,d.id,form.elements.letter.value.trim(),d.channel);
    if(!c||c.p!==d.p||d.channel==='invite'&&c.venue!==d.venue){status.textContent='你还没有写好，或此刻已不方便递出。';return}
    const job=Game.startFamilyRequest(form,d),ctrl=job.controller,receipts=[];
    const live=()=>valid(d)&&draft===d&&idle()&&job.live();
    status.textContent='你在等递信人回话…';
    let result;
    try{
      const reply=await M.turn(c,ctrl.signal,receipts);
      if(!live())return;
      if(reply?.unposted){status.textContent='未确认你要相邀，邀帖未递出。草稿仍在。';return}
      if(reply&&withDeltas(()=>persist(()=>R.commit(c,reply.r,reply.audit),c.letter?'托人递信':'递帖相邀')))result=reply.r;
      else status.textContent=rejected+'草稿仍在。';
    }catch(e){
      if(live())status.textContent=failure(e)+'草稿仍在。';
    }finally{job.release()}
    if(!result)return;
    draft=null;
    UI.closeNativePopup(modal);restoreForm(form);
    M.settle(receipts);UI.updateStatusbar();
    if(c.letter){UI.openSheet('NPC详情',null,c.id);toast('你已托人把信递出。')}
    else{
      UI.closeSheet();
      UI.actResult('回帖 · '+name(c.id),'「'+result.say+'」\n'+visitNote(result.visit),[]);
    }
  }
  const visitNote=v=>({offer:'你收到一张邀帖，可在「宫务 · 行事」答复。',agree:'你们已说定，可在「宫务 · 行事」赴约。',decline:'你收到婉辞，本旬已用过一帖。'})[v]||'';
  const failure=e=>{console.warn('[私下往来] 请求失败',e.noKey?'无接口':e.invalidJson?'JSON':e.timeout?'超时':e.trialError?'笔墨':e.missingReceipt?'回执':e.name||'未知');return e.noKey?'你尚未在设置里接入接口或选择笔墨。':rejected;};
  async function start(id,place,key){
    const visit=key&&SocialVisits.get(state,key),feast=place==='feast';
    if(opening||!R.isId(id)||key&&!visit)return;
    if(feast){
      if(!sceneCtx?.banquet||!sceneCtx.departure||key)return;
    }else if(!idle()||!visit&&(place==='gate'?!$('#sheet').classList.contains('on')||$('#sheetTitle').textContent!=='出宫':
      Game._place!==place||!$('#placeview').classList.contains('on')))return;
    const guests=feast?sceneCtx.lines.filter(l=>l.who==='npc'&&l.name&&l.text).map(l=>canonicalSceneWho(l.name)):[];
    const why=R.meetingReason(state,id,place,visit);
    if(why){toast(why);return}
    const c=R.openingContext(state,id,place,visit,guests);
    if(!c)return;
    const prior=phase,oldScene=sceneCtx,job=opening={...stamp(),controller:new AbortController()},receipts=[];
    const live=()=>opening===job&&valid(job)&&sceneCtx===oldScene&&phase==='RESOLVING'&&!job.controller.signal.aborted;
    phase='RESOLVING';
    UI.showBusy('铺排中','正在铺排这次相见……',true);
    let response,session;
    try{
      response=await M.opening(c,job.controller.signal,receipts);
      if(!live())return;
      if(!response){toast(rejected);return}
      if(!R.openingCurrent(c,guests)){toast('你们的去处已变，请重新相见。');return}
      ensureXunBook();
      const walk=place==='garden'&&!visit;
      let deltas;
      session=persist(()=>{
        const opened=R.open(state,id,place,visit,guests,response);
        // open 已扣本次闲逛的 10 精力。散步与初见同存同退，私约不算闲逛。
        if(opened&&walk)deltas=Game._recordGardenWalk(response.walkRecovery);
        return opened;
      },visit?'赴约':walk?'外出·御花园散步':place==='qushui'?'曲水亭·闲逛':'见礼 · '+R.places[place]);
      if(session&&deltas)UI.flashDeltas(deltas);
      if(!session)return;
    }catch(e){if(live())toast(failure(e));return}
    finally{
      if(opening===job){opening=null;if(valid(job)&&phase==='RESOLVING'){phase=prior;UI.hideBusy()}}
    }
    if(!session||!valid(job))return;
    if(visit&&typeof Achievements!=='undefined')Achievements.record(state,'visit',visit);
    show({...stamp(),session,feast},id,R.places[place],response.narrative,response.say);
    M.settle(receipts);UI.updateStatusbar();
  }
  function show(x,who,where,line,say){
    UI.closeSheet();
    sceneWhoHint=null;
    sceneCtx={romance:x,standalone:true,logged:true,who,cast:[who],lines:[],meta:{}};
    Game.setChatBg(where);Game.setChatSpeaker(who);
    $('#chatBody').innerHTML='';
    Game.sceneMeta({when:fmtTime(),where},[],true);
    Game.bubble('narr','',line);
    if(say){
      Game.bubble('npc',who,say);
      sceneCtx.lines.push({who:'npc',name:who,text:say});
    }
    $('#chatview').classList.add('on');UI.syncGlobalBar();
    Game.renderSceneOpts([]);
  }
  const prompts={probe:'你怎么看待我们之间的情分？',touch:'我想牵一牵你的手，你愿意吗？',ease:'上次的事，我想听听你的打算。你不愿意也无妨。',stop:'我想先退一步。'};
  function stage(kind){
    const x=sceneCtx?.romance,s=x?.session;
    if(!valid(x)||!s||!R.ongoing(state,s)||phase!=='EVENT_CHOICE')return;
    Game.closeChatMenu('inter',false);
    if(kind==='gift'){Game.openGift();return}
    const input=$('#chatInput'),venue=R.venue(state,s.id);
    const text=kind==='visit'&&venue?'不知你本旬可愿在'+SocialVisits.kinds[venue].where+'见一面？':prompts[kind];
    if(typeof text!=='string')return;
    sceneCtx.miaoyan?.controller?.abort();
    input.value+=(input.value?'\n':'')+text;
    captureDraft(input.value);
    input.focus();
  }
  function captureDraft(value){
    const x=sceneCtx?.romance;
    if(valid(x)&&!x.busy&&!x.done)x.words=String(value||'');
  }
  function gift(it){
    if(!sceneCtx?.romance?.session)return;
    const x=sceneCtx.romance;
    x.item=it;
    const signature=JSON.stringify(it);
    Game.stageSceneAct('拿出「'+it.name+'」',words=>{
      if(!heldItemVisible(state,x.item)||JSON.stringify(x.item)!==signature){
        Game.clearActChip();toast('原物已有变化，请重新选择');return;
      }
      return say(words,x.item);
    });
  }
  function render(){
    const x=sceneCtx.romance,p=x.session?.p;
    if(x.settlementShown){$("#chatOpts").innerHTML=Game.dialogueContinue();return;}
    const req=sceneCtx.miaoyan,canRetry=miaoyanCurrent(req,miaoyanFrame(sceneCtx),false);
    const retryLabel=miaoyanRetryLabel(canRetry&&req);
    const option=(kind,text)=>'<button type="button" class="chat-tool" onclick="Game.interAct(\''+kind+'\')">'+text+'</button>';
    const menu=p?'<button type="button" id="chatInterTrigger" class="chat-tool gift" aria-controls="chatInter" aria-expanded="false" onclick="Game.toggleInter()">互动</button>'+
      '<div class="miao-panel inter-panel" id="chatInter" role="group" aria-label="互动方式" hidden>'+
      option('gift','物品')+(p.boundary?option('ease','缓和'):option('probe','试探心意')+
        (!R.visitReason(state,p.id)&&!x.session.visit?option('visit','私下相约'):'')+
        (p.stage==='secret'?option('touch','亲近'):'')+option('stop','退一步'))+'</div>':'';
    const controls=Game.dialogueToolbar((x.done?'':miaoyanMenuHtml(sceneCtx))+menu);
    $('#chatOpts').innerHTML=(x.error?'<div class="chat-warn" role="status">'+esc(x.error)+'</div>':'')+controls+
      (x.done?'':Game.dialogueComposer({attrs:' data-guide-page="'+(p?'私下往来':'说明原委')+'"',canRetry,retryLabel,
        busy:!!req?.busy,maxLength:500,privateDraft:true}));
    if(!x.done){$('#chatInput').value=x.words||'';Game.renderActChip()}
  }

  function feedback(c,r){
    const receipt=c.p.memories.at(-1),change=receipt.before!==receipt.after?'你们如今的关系 · '+tag(c.id):'';
    const gift={give:'你交出了',accept:'你收下了',return:'你收回了'};
    const item=gift[r.gift]?gift[r.gift]+'「'+receipt.name+'」。':
      r.gift==='offer'?'你可以亲自答复收下或婉拒。':r.gift==='refuse'?'你拿出的东西还在手上。':'';
    const mail=r.mail==='open'?'你们已约好通书，可在宫谱托人递信。':r.mail==='close'?'你们已停了通书。':'';
    return [change,visitNote(r.visit),mail,item,r.witness?'你可在「布局 · 暗流账」回看此事。':''].filter(Boolean).join('　');
  }
  async function say(words,item){
    const ctx=sceneCtx,x=ctx?.romance;
    if(!valid(x)||x.busy||x.done||phase!=='EVENT_CHOICE')return;
    ctx.miaoyan?.controller?.abort();
    if(!words||words.length>500){toast('请写下你的话或动作，至多五百字。');return}
    const c=x.session?R.context(state,x.session.id,words,'face',x.session,item):K.context(state,x.trace,words);
    if(!c){toast('你眼下不便再谈，先核对去处和物件。');return}
    x.error='';x.words=words;x.busy=true;phase='RESOLVING';
    const sent=(item?'（拿出「'+item.name+'」）':'')+words;
    const delivery=Game.beginPlayerDelivery(x,sent);Game.chatBusy(true);
    const ctrl=x.controller=new AbortController(),receipts=[];
    const live=()=>valid(x)&&sceneCtx===ctx&&phase==='RESOLVING'&&!ctrl.signal.aborted;
    let accepted=false;
    try{
      const reply=x.session?await M.turn(c,ctrl.signal,receipts):await M.respond(c,ctrl.signal,receipts);
      if(!live())return;
      if(!reply||!withDeltas(()=>persist(()=>x.session?R.commit(c,reply.r,reply.audit):K.resolve(c,reply)))){
        console.warn('[私下往来] 未结算', reply?'行动校验或保存':'回包校验');x.error=rejected;return;
      }
      accepted=true;x.words='';ctx.pendingAct=null;delete x.item;
      Game.finishPlayerDelivery(x,delivery,true);
      M.settle(receipts);
      const r=x.session?reply.r:reply;
      ctx.lines.push({who:'me',text:sent},{who:'npc',name:ctx.who,text:r.say,act:r.act});
      Game.bubble('npc',ctx.who,'',[...(r.act?[{act:r.act}]:[]),{text:r.say}],[]);
      const text=x.session?(reply.safeTalk?'这次只记下对话，物件仍在行囊。':feedback(c,r)):'你已说明原委，可在「布局 · 暗流账」回看。';
      if(text)Game.bubble('sys','',text);
      if(!x.session)x.done=true;
      UI.updateStatusbar();
    }catch(e){
      if(live())x.error=accepted?'你们的往来已记下，请到宫谱查看。':failure(e);
    }finally{
      if(live()){
        if(!accepted)Game.finishPlayerDelivery(x,delivery,false);
        x.busy=false;x.controller=null;
        Game.renderSceneOpts([]);
        Game.scrollChatEnd();
      }
    }
  }
  function finish(){
    const x=sceneCtx?.romance;
    if(!valid(x)||!idle()&&phase!=='EVENT_CHOICE'||x.busy)return;
    if(x.session&&!x.settlementShown){
      const p=R.person(state,x.session.id);
      const meetingNo=p?(p.meetings.indexOf(x.session.meeting)+1||p.visits):0;
      const rows=p?.memories.filter(m=>m.meeting===meetingNo&&m.turn===x.session.turn)||[];
      const stage=R.labels[p?.stage]||'',before=R.labels[rows[0]?.before]||stage;
      const change=rows.some(m=>m.before!==m.after);
      const extras=[];
      const giftLabel={give:'已交出',accept:'已收下',return:'已退还'};
      for(const m of rows){
        if(giftLabel[m.gift]&&m.name)extras.push(giftLabel[m.gift]+'「'+m.name+'」。');
        if(m.visit==='offer')extras.push('已记下邀帖。');
        else if(m.visit==='agree')extras.push('已应约。');
        else if(m.visit==='decline')extras.push('已婉辞邀帖。');
        if(m.mail==='open')extras.push('已约好通书。');
        else if(m.mail==='close')extras.push('已停通书。');
      }
      const summary=(rows.length?'本次对话已记入宫谱。':'本次会面已记入宫谱。')+(stage?'当前关系：'+(change&&before!==stage?before+' → ':'')+stage+'。':'')+(extras.length?' '+[...new Set(extras)].join(''):'');
      x.settlementShown=true;x.done=true;
      Game.bubble('sys','',summary);
      $('#chatOpts').innerHTML=Game.dialogueContinue();
      Game.scrollChatEnd();return;
    }
    if(x.trace&&x.done&&!x.settlementShown){
      x.settlementShown=true;
      Game.bubble('sys','','本次说明已记入「布局 · 暗流账」。');
      $('#chatOpts').innerHTML=Game.dialogueContinue();
      Game.scrollChatEnd();return;
    }
    if(x.feast){Game.sceneDone();return}
    sceneCtx=null;currentEvent=null;phase='FOCUS_SELECT';
    $('#chatview').classList.remove('on');$('#chatBg').classList.remove('on');
    syncActionState();saveActionProgress();
    if(Game.showCourtEnding())return;
    if(x.session?.place==='gate'){UI.openSheet('出宫');return}
    if(cityTripActive(state)){Game.openCity();return}
    if(Game._place&&!x.session?.visit){Game.renderPlaceActs();UI.syncGlobalBar();return}
    Game.leavePlace();Game.backHome();UI.goHome();
  }
  function respond(i){
    const t=state.romance?.traces[i];
    if(!idle()||!K.active(state,t)||!K.visible(state,t)||!['question','pending'].includes(t.status)||
      cityTripActive(state)||courtDetained(state)||disguiseActive(state))return;
    const where=isEmperorInSave(state,t.holder)?'养心殿':activePersonalMaids(state).some(x=>x.id===t.holder)?'本宫':'宫道';
    show({...stamp(),trace:t},t.holder,where,'你来说明这件事。'+K.fact(state,t),t.status==='question'?t.say:'');
  }
  function ledger(short=false){
    const rows=(state.romance?.traces||[]).flatMap((t,i)=>{
      const pending=t.status==='question'&&K.active(state,t);
      if(!K.visible(state,t)||short&&!pending)return [];
      const who=K.display(state,t);
      const approach=!short&&!t.via&&t.status==='pending'&&K.active(state,t);
      const act=pending||approach?'<button type="button" class="itemrow" data-romance-question onclick="RomanceTalk.respond('+i+')" '+
        (!idle()||cityTripActive(state)||courtDetained(state)||disguiseActive(state)?'disabled':'')+'><span>'+
        esc(pending?who+'有话问你':'你可以先找'+who+'谈谈')+'</span><span class="go">'+(short?'去办':'说明原委')+' ›</span></button>':'';
      if(short)return [act];
      const told=['question','warn','protect','sanction'].includes(t.status);
      const label=told?K.statuses[t.status]:t.answer?'你已说明':K.kinds[t.kind];
      const penalty=t.status==='sanction'?note('你的宠爱减了 '+t.penalty+'，他暂时不能入宫。'):'';
      return ['<details class="case-record" data-romance-trace'+(pending?' open':'')+'><summary>'+esc(date(t.turn)+' · '+who+' · '+label)+'</summary>'+
        note(K.fact(state,t))+(t.asked?note(who+'问你「'+t.asked+'」'):'')+(t.answer?note('你说「'+t.answer+'」'):'')+(told||t.answer?note(who+'说「'+t.say+'」'):'')+penalty+act+'</details>'];
    }).reverse().join('');
    if(short)return rows;
    return rows?'<div class="sec" data-romance-ledger><div class="sec-cap">私下往来</div>'+rows+'</div>':'';
  }
  function restNotice(){
    // 无论有无暗中转述，玩家看到的提示相同。
    if(!state.romance?.traces.some(t=>K.visible(state,t))||!routedModelReady('other'))return '';
    const ink=typeof Trial!=='undefined'&&Trial.scope&&Trial.usesInk(loadSettings(),'other');
    return note('私下往来若有下文，每旬至多另问一人（'+(ink?'保存后计笔墨':'自配接口按次计费')+'）。');
  }
  // 有亲历或明确转述才单独问知情人。每次过旬最多处理一人；失败保留原事实，不代判泄露。
  async function beforeRest(t,next){
    if(reviewing)return;
    const c=K.forRest(state)===t&&K.context(state,t);
    if(!c||!routedModelReady('other'))return next();
    let resume=true;
    const job=reviewing={...stamp(),controller:new AbortController()},receipts=[],prior=phase;
    const live=()=>valid(job)&&reviewing===job&&!job.controller.signal.aborted;
    phase='RESOLVING';
    try{
      const r=await M.respond(c,job.controller.signal,receipts);
      if(!live())return;
      if(withDeltas(()=>persist(()=>K.resolve(c,r),'',()=>{resume=false}))){
        M.settle(receipts);
        if(['question','warn','protect'].includes(t.status))toast('有人向你提起旧事，可在「布局 · 暗流账」查看。',3500);
      }
    }catch(e){
      if(live())toast('你暂未听到下文，往来的记录仍在。');
    }finally{
      if(live()){phase=prior;reviewing=null;if(resume)next()}
    }
  }
  return {reset,persist,registry,detail,timeline,controls,mailRow,mailReply,openPost,meeting,escortHint,invitations,appointment,cancel,
    compose,restoreForm,send,start,stage,captureDraft,gift,render,say,finish,respond,ledger,restNotice,beforeRest};
})();
