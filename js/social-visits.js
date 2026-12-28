/* 双向交游：帖子、约定、赴约及失约均由本地存档结算，模型负责会面情节。 */
const SocialVisits=(()=>{
  const kinds={garden:{label:'赏花',where:'御花园'},tea:{label:'品茶',where:'曲水亭'},home:{label:'小聚',where:''}};
  const validStatuses=['offered','booked','attended','missed','declined','cancelled'];
  const turn=s=>Number(s?.turn)||0;
  const rows=s=>Array.isArray(s?.socialVisits)?s.socialVisits:[];
  const id=(s,who,from)=>'social-'+turn(s)+'-'+from+'-'+encodeURIComponent(who).replace(/'/g,'%27');
  const get=(s,key)=>rows(s).find(x=>x.id===key);
  const pending=s=>rows(s).filter(x=>x.turn===turn(s)&&['booked','offered'].includes(x.status));
  const name=who=>dispName(who);
  const privateWho=who=>typeof Romance!=='undefined'&&Romance.isId(who);
  // 私约和普通邀帖共用名额、索引与行事入口。决定是否赴约的是双方原话，不使用普通帖的成算。
  function privatePost(s,who,from,kind,status,source){
    if(!source||!privateWho(who)||Romance.visitReason(s,who,from)||kind!==Romance.venue(s,who)||
       !(from==='npc'?status==='offered':from==='player'&&['booked','declined'].includes(status)))return null;
    const r=add(s,who,from,kind,status);
    if(!r)return null;
    r.private=true;r.source=source;r.binding=Romance.postKey(s,Romance.person(s,who));
    return r;
  }
  function ready(s,r){
    const p=Romance.person(s,r.who);
    return !!p&&Romance.validPost(s,r)&&!Romance.sealedPost(s,r)&&!p.boundary&&
      !Romance.contactReason(s,r.who)&&r.kind===Romance.venue(s,r.who);
  }
  function normalize(s){
    const seen=new Set();
    s.socialVisits=rows(s).filter(r=>r&&typeof r.who==='string'&&['player','npc'].includes(r.from)&&
      Object.hasOwn(kinds,r.kind)&&Number.isInteger(r.turn)&&r.turn>=0&&r.turn<=turn(s)&&validStatuses.includes(r.status))
      .filter(r=>{r.id=id({turn:r.turn},r.who,r.from);if(seen.has(r.id))return false;seen.add(r.id);return true})
      .map(r=>({...r,...(!privateWho(r.who)&&npcStoryExit(s,r.who)&&['booked','offered'].includes(r.status)?{status:'cancelled'}:{}),food:Array.isArray(r.food)?[...new Set(r.food.filter(x=>typeof x==='string'))].slice(0,4):[]}));
  }
  function available(s,who){
    if(privateWho(who))return Romance.met(s,who)&&!Romance.contactReason(s,who);
    if(isEmperorInSave(s,who))return !npcStoryExit(s,who)&&!s.emperor?.absence;
    const n=s.npcs?.[who];
    return !!n&&!npcStoryExit(s,who)&&!courtInPeril(who,s)&&!npcLifeRestricted(n)&&
      !/幽禁|冷宫|禁足|病重|卧床|薨|殁/.test(String(n.status||'')+String(n.note||''));
  }
  function chance(who,kind='home'){
    if(privateWho(who)||!available(state,who)||pending(state).some(r=>r.who===who))return 0;
    let c=inviteChance(who);
    if(UI.isEmperorId(who))return c;
    if(!c)return 0;
    const n=state.npcs[who],a=n.lifeArc||{},gap=Math.max(0,rankGapToMe(who));
    // 身子不便、宫务忙碌与位份礼数各有影响，同一近况只扣一次。
    const health=Math.max((a.postpartumUntil||0)>turn(state)?0.18:0,
      a.pregnancy&&a.pregnancy.due<=turn(state)+2?0.12:0,
      /养病|抱恙|守丧|忙|病/.test(String(n.status||'')+String(n.note||''))?0.10:0);
    const etiquette=gap>=3?(kind==='home'?Math.min(0.18,0.06+0.02*(gap-3)):Math.min(0.10,0.04+0.01*(gap-3))):0;
    c-=health+etiquette+(npcVisitedThisXun(who)?0.06:0)+(kind==='home'?0.04:0);
    if(samePalacePeer(state,who))c+=0.15;
    return Math.max(relTier(who).key==='cold'?0.05:0.20,Math.min(.95,c));

  }
  function add(s,who,from,kind,status){
    if(!Object.hasOwn(kinds,kind)||!['npc','player'].includes(from)||!available(s,who))return null;
    if(pending(s).some(r=>r.who===who)||get(s,id(s,who,from)))return null;
    const r={id:id(s,who,from),who,from,kind,status,turn:turn(s),food:[]};
    (s.socialVisits??=[]).push(r);return r;
  }
  function location(r){
    if(r.kind!=='home')return kinds[r.kind].where;
    if(r.from==='player')return Game.homeLocation()||'本宫住处';
    const n=state.npcs?.[r.who]||{};
    const place=typeof n.palace==='object'?n.palace?.name:n.palace;
    return String(residenceOf(state,r.who)||n.location||place||name(r.who)+'住处');
  }
  // 帖子和当面正式相邀共用名额、精力、应约判定和同一份赴约记录。
  function invitationBlock(who,kind){
    if(courtDetained()||disguiseActive(state))return '眼下不便相邀';
    if(!inviteCandidates().some(c=>c.id===who)||!Object.hasOwn(kinds,kind)||!available(state,who)||
      pending(state).some(r=>r.who===who)||get(state,id(state,who,'player')))return '此人眼下不便赴约';
    if(state.inviteTurn===state.turn)return '本旬的帖子已经递过了';
    return (state.energy??0)<INVITE_ENERGY?'精力不足':'';
  }
  function sendInvitation(who,kind,refused=false){
    if(invitationBlock(who,kind))return null;
    const accepted=!refused&&Math.random()<chance(who,kind);
    const r=add(state,who,'player',kind,accepted?'booked':'declined');
    if(!r)return null;
    ensureXunBook();state.energy-=INVITE_ENERGY;state.inviteTurn=state.turn;
    logXunAction('相邀·'+name(who));
    return r;
  }
  function invited(who,kind){
    if(phase!=='FOCUS_SELECT'||!state?.protagonist)return;
    const block=invitationBlock(who,kind);
    if(block){toast(block);return}
    const r=sendInvitation(who,kind);
    if(!r)return;
    const booked=r.status==='booked';
    if(booked)chronicleAdd(name(who)+'应了'+kinds[kind].label+'之约。');
    syncActionState();UI.updateStatusbar();UI.closeSheet();
    UI.actResult('相邀 · '+name(who),booked?'回帖已送来，'+name(who)+'愿与你'+kinds[kind].label+'。本旬可在「宫务 · 行事」赴约。':inviteRefusalText(who,kind),[]);
  }
  function dialogueOptions(who){
    if(!dialogueKnownActor(state,who)||courtDetained()||disguiseActive(state)||!available(state,who))return null;
    if(isEmperorInSave(state,who))who=emperorKey();
    if(!inviteCandidates().some(c=>c.id===who))return null;
    const current=pending(state).find(r=>r.who===who);
    return {who,maySend:!invitationBlock(who,'home'),cost:INVITE_ENERGY,
      mayOffer:!UI.isEmperorId(who)&&!current&&!get(state,id(state,who,'npc')),
      current:current&&{id:current.id,kind:current.kind,status:current.status,from:current.from}};
  }
  function dialogue(v,rows){
    const opts=dialogueOptions(v.npc),kind=v.activity;
    if(!opts||!Object.hasOwn(kinds,kind)||v.wait!==0||v.effective!==true||v.source!=='say')return '';
    const {who,current}=opts;
    let r,charge='';
    if(v.from==='player'){
      if(!opts.maySend||!['proposed','refused'].includes(v.stage)||!dialoguePlayerLine(rows,v.basis,v.npc))return '';
      r=sendInvitation(who,kind,v.stage==='refused');
      charge=' · 精力 −'+INVITE_ENERGY;
    }else if(v.from==='npc'){
      if(!opts.mayOffer&&(!current||current.from!=='npc'||current.status!=='offered'||current.kind!==kind||v.id!==current.id))return '';
      if(!['proposed','done','refused','withdrawn'].includes(v.stage))return '';
      if(['done','refused'].includes(v.stage)&&(!dialoguePlayerLine(rows,v.answerLine,v.npc)||
        dialogueIndex(v.answerLine)<=dialogueIndex(v.line)))return '';
      if(current&&v.stage==='proposed'||!current&&v.stage==='withdrawn')return '';
      r=current?get(state,current.id):add(state,who,'npc',kind,'offered');
      if(r)r.status=({proposed:'offered',done:'booked',refused:'declined',withdrawn:'cancelled'})[v.stage];
    }
    if(!r)return '';
    const note={booked:'已约定，本旬可在宫务赴约',declined:'未成约',cancelled:'已撤回邀帖',offered:'待你答复'}[r.status];
    return dialogueReceipt(state,{kind:'visit',npc:v.npc,stage:r.status,visitId:r.id},
      '与'+name(who)+'相约'+kinds[kind].label+' · '+note+charge);
  }
  function offer(v,next){
    if(!v||privateWho(v.id)||v.kind!=='consort'||!['friend','familiar','stake','errand'].includes(v.reasonKind)||!available(state,v.id)||
      pending(state).some(r=>r.who===v.id)||Math.random()>=(samePalacePeer(state,v.id)?0.70:0.55))return false;
    const kind=rankGapToMe(v.id)>=3?'home':(['garden','tea','home'][Math.floor(Math.random()*3)]);
    const r=add(state,v.id,'npc',kind,'offered');
    if(!r)return false;
    persistCurrent();
    const shown=Game.offerGateVisit(v.id,yes=>{answer(r.id,yes,true);next()}, {invite:true,text:name(v.id)+'遣人送来帖子，邀你到'+location(r)+' '+kinds[kind].label+'。应约后可在本旬赴约。'});
    if(!shown){toast(name(v.id)+'递来邀帖，可在宫务答复');next()}
    return true;
  }
  function answer(key,yes,fromGate=false){
    const r=get(state,key);
    if(!r||r.status!=='offered'||r.turn!==turn(state))return false;
    if(privateWho(r.who)){
      if(phase!=='FOCUS_SELECT'||r.from!=='npc')return false;
      if(typeof yes!=='boolean'||!ready(state,r))return false;
      if(!RomanceTalk.persist(()=>{
        r.accepted=yes;
        Romance.markVisit(state,r,yes?'booked':'declined');
        return true;
      }))return false;
      UI.renderSheet('待办详情',r.id,true);return true;
    }
    if(!available(state,r.who)){r.status='cancelled';persistCurrent();return false}
    r.status=yes?'booked':'declined';
    chronicleAdd(name(r.who)+(yes?'相邀'+kinds[r.kind].label+'，你应下帖子。':'邀你'+kinds[r.kind].label+'，你婉辞了。'));
    syncActionState();
    if(!fromGate){UI.renderSheet('待办详情',r.id,true);toast(yes?'已应约，本旬可赴约':'已回绝帖子')}
    else if(yes)toast('已应约，可在宫务赴约');
    return true;
  }
  const foodKey=x=>JSON.stringify([x.name,x.quality||'',x.src||'',!!x.dark,x.note||'']);
  function foodRows(s){
    const out=new Map();
    for(const item of s.inventory||[]){
      if(!item?.name||itemKindOf(item)!=='food'||!(Number(item.count)>=1))continue;
      const k=foodKey(item);
      if(!out.has(k))out.set(k,{key:k,item,count:0});
      out.get(k).count+=Number(item.count);
    }
    return [...out.values()];
  }
  function prepared(s,r){
    return r.kind==='home'&&r.from==='player'?foodRows(s).filter(x=>(r.food||[]).includes(x.key)):[];
  }
  function toggleFood(key,i){
    const r=get(state,key),f=foodRows(state)[i];
    if(phase!=='FOCUS_SELECT'||r?.status!=='booked'||r.turn!==turn(state)||r.kind!=='home'||r.from!=='player'||!f)return;
    const list=prepared(state,r).map(x=>x.key);
    if(list.includes(f.key))r.food=list.filter(x=>x!==f.key);
    else if(list.length>=4){toast('最多备四样吃食');return}
    else r.food=[...list,f.key];
    persistCurrent();UI.renderSheet('待办详情',key,true);
  }
  function details(r){
    const back='<button class="backbtn" onclick="UI.sheetBack()">◀ 返回</button>';
    if(!r)return back+'<div class="sheet-note">此约已结。</div>';
    if(privateWho(r.who))return back+RomanceTalk.appointment(r);
    const text=`<div class="sec" data-guide-page="${r.status==='offered'?'邀帖':'赴约'}"><div class="nd-nm">与${esc(name(r.who))}之约</div><div class="nd-rk">${esc(kinds[r.kind].label)} · ${esc(location(r))} · ${r.turn===turn(state)?'本旬':esc(turnDateLabel(r.turn)||'旧约')}</div></div>`;
    if(r.status==='offered')return back+text+`<div class="setbtns"><button class="btn btn-primary" onclick="SocialVisits.answer('${r.id}',true)">应约</button><button class="btn btn-line" onclick="SocialVisits.answer('${r.id}',false)">婉辞</button></div>`;
    if(r.status!=='booked'||r.turn!==turn(state))return back+text+'<div class="sheet-note">此约已结。</div>';
    const selection=prepared(state,r);
    const suitable=r.kind==='home'&&r.from==='player';
    const foods=suitable?`<div class="sec"><div class="sec-cap">备食 · ${selection.length}/4</div>${foodRows(state).map((f,i)=>`<button class="itemrow" aria-pressed="${selection.some(x=>x.key===f.key)}" onclick="SocialVisits.toggleFood('${r.id}',${i})"><span>${esc(f.item.name)} ×${f.count}</span><span class="cnt">${selection.some(x=>x.key===f.key)?'已备':'择取'}</span></button>`).join('')||'<div class="sheet-note">行囊暂无可备的吃食。</div>'}</div>`:'';
    const look=typeof Wardrobe!=='undefined'?Wardrobe.worn(state).map(x=>x?.name).filter(Boolean).join('、'):'';
    return back+text+`<div class="sec"><div class="sec-cap">赴约衣着</div><div class="sheet-note">${esc(look)}</div><button class="btn btn-line" onclick="UI.closeSheet();Fitting.open()">梳妆</button></div>`+foods+
      `<div class="setbtns"><button class="btn btn-primary" onclick="SocialVisits.attend('${r.id}')">赴约</button></div>`;
  }
  function ledger(s){return pending(s).filter(r=>!privateWho(r.who)||!Romance.sealedPost(s,r)).map(r=>`<button class="itemrow" data-social-id="${escAttr(r.id)}" onclick="UI.goSheet('待办详情',this.dataset.socialId)"><span>与${esc(name(r.who))}之约</span><span class="cnt">${r.status==='offered'?'待答复':'本旬赴约'}</span><span class="go">详情 ›</span></button>`).join('')}
  function attend(key){
    const r=get(state,key);
    if(phase!=='FOCUS_SELECT'||!r||r.status!=='booked'||r.turn!==turn(state))return;
    if(privateWho(r.who)){
      if(!ready(state,r)){toast('你们此刻不便赴约。');return}
      return RomanceTalk.start(r.who,Romance.placeOf(r.kind),r.id);
    }
    if(courtDetained()){toast('禁足期间不能赴约');return}
    if(!available(state,r.who)){r.status='cancelled';chronicleAdd(name(r.who)+'临时不能赴约，此约作罢。');syncActionState();UI.renderSheet('待办详情',key,true);return}
    const dg=disguiseActive(state);if(dg&&(r.who===dg.who||r.who===dg.name)){toast('此时不便与她相见');return}
    const food=prepared(state,r);
    if(r.food.length!==food.length){r.food=food.map(x=>x.key);persistCurrent();UI.renderSheet('待办详情',key,true);toast('行囊中的吃食已有变化，请重新核对');return}
    const where=location(r),who=r.who,emp=UI.isEmperorId(who);
    const clothes=typeof Wardrobe!=='undefined'?Wardrobe.worn(state).map(x=>x?.name).filter(Boolean).join('、'):'';
    const host=r.from==='player'&&r.kind==='home';
    const msg=`第${xunNo()}旬：主控与${name(who)}早已约定本旬在${where}${kinds[r.kind].label}，现在双方如约相见。邀请方为${r.from==='player'?'主控':name(who)}。${host?'主控备了'+(food.map(x=>x.item.name).join('、')||'寻常茶水')+'；只有列明的道具是主控事前备的，实际消耗由前端结算。':''}主控赴约穿着：${clothes||'当前装束'}。以两人的真实交情、位份与性情铺开交游。由约定的本人自然开口，可聊眼前风物、吃食、共同兴趣或趣事；先让主控接话，话题转到旧事或近况时再自然承接，不要代玩家说话。用 scene.state="ongoing"、scene.who="${emp?'皇帝':who}"、scene.where="${where}"，parts 内至少一段本人亲口对白。开场只写相见，不另行扣物或数值。玩家结束对话后照常结算。 `;
    UI.closeSheet();
    Game.round1(msg,'赴约·'+name(who),0,{skipDice:true,forceScene:true,whoHint:emp?'皇帝':who,hostGuest:host?who:undefined,displayGuest:!emp&&host?who:undefined,
      socialAppointment:{id:key,where,who,food:food.map(x=>x.key)},mode:{kind:'act',who:emp?'皇帝':who,text:'赴约·'+name(who),ctx:[who,name(who)]}});
  }
  function canCommit(account){
    const r=get(state,account.id);
    return !!r&&!privateWho(r.who)&&r.status==='booked'&&r.turn===turn(state)&&available(state,r.who)&&
      account.food.every(k=>prepared(state,r).some(f=>f.key===k));
  }
  function commit(account){
    if(!canCommit(account))return false;
    const r=get(state,account.id);
    r.served=prepared(state,r).filter(f=>account.food.includes(f.key)).map(f=>f.item.name);
    for(const k of account.food){
      const f=(state.inventory||[]).find(x=>foodKey(x)===k&&Number(x.count)>0);
      if(f)f.count=Number(f.count)-1;
    }
    state.inventory=(state.inventory||[]).filter(x=>x&&(!Number.isFinite(Number(x.count))||Number(x.count)>0));
    r.status='attended';
    if(typeof Achievements!=='undefined')Achievements.record(state,'visit',r);
    r.food=[];
    chronicleAdd('与'+name(r.who)+'赴'+kinds[r.kind].label+'之约。');
    return true;
  }
  function expire(s){
    const missed=[];
    for(const r of rows(s)){
      if(r.turn!==turn(s)||!['booked','offered'].includes(r.status))continue;
      if(privateWho(r.who)){
        Romance.markVisit(s,r,r.status==='booked'&&ready(s,r)?'missed':'cancelled');
        if(r.status==='missed')missed.push(name(r.who));
        continue;
      }
      if(r.status==='offered'||!available(s,r.who)){r.status='cancelled';continue}
      r.status='missed';r.food=[];
      if(typeof Achievements!=='undefined')Achievements.record(s,'visit',r);
      const who=UI.isEmperorId(r.who)?emperorKey():r.who;
      const n=s.npcs?.[who]||{},a=n.profile?.traits||n.hidden?.真实性情||n.personality||'';
      const proud=/骄矜|傲慢|暴躁|记仇|好胜|多疑|刻薄/.test(String(a));
      const before=relNumOf(who)??0,loss=proud?4:2;
      const after=relIsHatred(who)?Math.min(100,before+loss):Math.max(UI.isEmperorId(who)?0:-100,before-loss);
      relSetNum(who,after);
      const note='失了与'+name(r.who)+'的'+kinds[r.kind].label+'之约：'+(relIsHatred(who)?'仇恨 +':UI.isEmperorId(who)?'宠爱 −':'好感 −')+Math.abs(after-before)+'。';
      chronicleAdd(note);npcLifeIssue('本宫','约定/失约/'+r.id,note);
      if(!UI.isEmperorId(who)&&Math.random()<(proud?.7:rankGapToMe(who)>=2?.45:.22))r.rebuke=true;
      missed.push(name(r.who));
    }
    s.socialVisits=rows(s).filter(r=>turn(s)-r.turn<=30);
    return missed;
  }
  function rebuke(s){
    const r=rows(s).find(r=>!privateWho(r.who)&&r.rebuke&&!r.rebukeShown&&r.turn<turn(s)&&turn(s)-r.turn<=3&&available(s,r.who));
    return r?{id:r.who,kind:'consort',reasonKind:'social-rebuke',reason:'你上旬失了她的'+kinds[r.kind].label+'之约，她特意来问其缘故',socialRebuke:r.id}:null;
  }
  function markRebuke(v){const r=get(state,v?.socialRebuke);if(r){r.rebukeShown=true;persistCurrent()}}
  return {kinds,id,normalize,privatePost,ready,pending,get,chance,invited,dialogueOptions,dialogue,offer,answer,foodRows,prepared,toggleFood,details,ledger,attend,canCommit,commit,expire,rebuke,markRebuke};
})();
