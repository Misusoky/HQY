'use strict';
// c 为实情。c.view 是仅凭目击、传话、复核和公报得知的副本。
// 任何列表、建议或台词只能用案号找 view，不能拿实情反推未知内容。
function learn(c,source,text,by=false,proof='',publish=true){
  const s=state,t=OFFENCES[c.topic];
  const v=c.view??={id:c.id,target:c.target,topic:c.topic,opened:s.turn,notes:[],proof:[],status:'待核',aides:[]};
  if(by)v.by=c.by;
  if(proof&&!v.proof.includes(proof)){
    v.proof.push(proof);
    s.evidence.push({id:c.id,type:proof,turn:s.turn,text,source});
  }
  if(v.notes.some(r=>r.text===text))return;
  v.notes.push({source,text,time:fmtTime(),turn:s.turn});
  if(publish)brief(t.title+' · '+text,c.target,source);
  else if(publish!==null)note(text);
}
function currentViews(s=state){
  return [...s.cases.map(c=>c.view).filter(Boolean),...s.caseArchive].sort((a,b)=>b.opened-a.opened);
}
function openCurrent(a,b,x){
  const s=state,n=s.npcs[a];
  if(!x||x.used||x.a!==a||x.b!==b||x.turn>=s.turn||!activeParty(b)||!inCourt(a)||n.silver<Flow.openingFee)return;
  if(b==='player'&&!x.truth&&spendGuard('敛息佩')){
    x.used=true;n.lastPlot=s.turn;n.silver-=Flow.openingFee;
    ledger(a,'未果',b,'没能调到'+OFFENCES[x.topic].book);
    brief('有人想调你的'+OFFENCES[x.topic].book+'，值房没给看。敛息佩已经用掉。','','护身');
    return;
  }
  const row=OFFENCES[x.topic],c={id:'a'+(++s.issueSeq),by:a,target:b,started:s.turn,step:0,next:s.turn+1,topic:x.topic,
    cause:x.key,truth:x.truth,clerk:s.clerks[x.topic].name,knows:[a],trail:[],aides:[],backers:[]};
  x.used=true;n.silver-=Flow.openingFee;n.lastPlot=s.turn;
  if(numericRules(s))c.numeric=1;
  s.cases.push(c);
  ledger(a,'查账',b,row.book);
  if(!c.truth&&b!=='player')link(a,b,'构陷',row.title);
  if(b==='player'&&spendGuard('耳报铃'))learn(c,'耳报铃',actorName(a)+'派人来查你的'+row.book+'。耳报铃已经用掉。',true);
  else if(observed(a))learn(c,'眼线',actorName(a)+'在打听'+actorName(b)+'的'+row.receipt+'，还不知道她拿来做什么。',true);
  else if(b==='player'||dice()<Flow.rumor)learn(c,'传闻','听说有人在找'+actorName(b)+'的'+row.receipt+'。还没见到原件。');
}
function clerkIntent(c){
  const k=state.clerks[c.topic],n=state.npcs[c.by],row=Flow.clerk;
  const ally=k.favor===c.by,loyal=k.favor===c.target;
  return weighted([
    {result:'agree',weight:row.agree+k.greed*5+(ally?20:0)+(c.truth?40:0)+4*n.authority},
    {result:'refuse',weight:row.refuse+k.caution*4+k.trust*2-(c.truth?14:0)},
    {result:'warn',weight:row.warn+k.mercy*4+(loyal?30:0)+k.trust}
  ]).result;
}
// 复查只冲回原案真的扣掉的部分，不能在旧卷里猜数字，也不让当事人白拿增益。
function rulingSnapshot(s,id){
  const n=personal(id);
  return id==='player'?{silver:n.silver,fear:n.attributes.忌惮,favor:mlFavor(s)}:
    {silver:n.silver,fear:n.fear,favor:n.favor,repute:n.repute};
}
function recordRuling(s,c,before){
  const now=rulingSnapshot(s,c.target);
  const loss=Object.fromEntries(Object.keys(before).map(k=>[k,Math.max(0,before[k]-now[k])]));
  c.view.fine=loss.silver;
  const credit=s.npcs[c.by];
  loss.credit=within(credit.repute+4)-credit.repute;credit.repute+=loss.credit;
  (s.rulings??={})[c.id]={id:c.target,turn:s.turn,loss};
}
function penalty(id,kind,amount,text,ref){
  const s=state,n=personal(id),player=id==='player';
  if(player&&['unproven','false'].includes(kind)){
    if(spendGuard('免罪金牌（小）')){
      brief('你呈了免罪金牌，免去这次处分。');return '你呈牌免罚。';
    }
    if(spendGuard('替身纸人')){
      brief('替身纸人替你挡了这次处分，已经用掉。');return '你免了这次责罚。';
    }
  }
  const taken=Math.min(n.silver,amount);
  n.silver-=taken;
  const old=actorName(id);
  if(player){
    n.attributes.忌惮=within(n.attributes.忌惮-4);
    changeRelation('皇帝',-5);
    if(kind==='false'||kind==='forged'){
      s.strikes++;
      if(s.strikes>=3){banish(text);return '你迁入了冷宫。'}
      demote(courtLower(s,rankTitleOf(n.rank)));
    }
  }else{
    const a=n.lifeArc;
    n.favor=within(n.favor-6);n.repute=within(n.repute-10);n.fear=within(n.fear-3);
    a.penaltyUntil=s.turn+2;
    if(kind!=='unproven'&&s.turn-(a.lastCensure??-99)>=3){
      requireGame(!!ref,'处分应当出自案卷。');
      a.censures=[...(a.censures||[]).filter(x=>s.turn-x.turn<=12),{arc:ref,turn:s.turn}].slice(-4);
      a.lastCensure=s.turn;
      n.penalties=(n.penalties||0)+1;
    }
    ledger(id,'处分','',text);
  }
  return taken?(player?'你被罚去'+taken+'两银子。':old+'罚银'+taken+'两。'):old+'按例受责，已无余银可缴。';
}
function demote(lower){
  const s=state,p=s.protagonist;
  if(rankScoreOf(lower)>=rankScoreOf(p.rank))return;
  p.rank=rankWithGrade(lower);delete s.topGrant;delete s.courtRankChoice;
  s.rankProg.rankChangedTurn=s.turn;s.scrollProgress.demoted=true;
  p.salary='每月'+monthlySalaryFor(p.rank)+'两，月初份例领取';
  if(!addressIsHighRank(p.rank)&&s.palaceOffice){delete s.palaceOffice;giveUpCourtFeast(s,FEAST_ME)}
  syncPalaceRoster(s,'player');CourtCircles.sync(s);
  brief('你降为'+courtLabel(p.rank)+'，住在'+s.world.residence+'。');
}
function banish(reason){
  if(courtInExile())return;
  const s=state;
  s.npcLife.downfall={cold:true,reason,turn:s.turn};
  delete s.palaceOffice;delete s.xunIntent;s.at='home';delete s.outsidePalace;
  s.world.residence='冷宫';s.location='冷宫';s.world.mainConsort='';
  for(const r of s.appointments)if(r.status==='booked')r.status='cancelled';
  for(const n of Object.values(s.npcs))if(n.spy)n.spy.active=false;
  syncPalaceRoster(s,'player');tidyCourt(s);
  const text=reason+'。你被撤了牌子，迁入冷宫。';
  chronicleAdd(text);brief(text);
}
function closeCase(c,result,text,{publicCase=false,reveal=false}={}){
  if(c.closed)return;
  const s=state,row=OFFENCES[c.topic];
  c.closed=s.turn;c.result=result;
  summaryCount('case.'+result);
  for(const id of c.knows)if(id!=='player'&&s.npcs[id])ledger(id,result,c.target,row.title);
  if(c.view||publicCase){
    if(!publicCase&&!c.view?.by&&!c.view?.proof.length&&!c.view?.filed)
      text='后来没有再听见这件事的消息。';
    learn(c,publicCase?'公报':'回话',text,reveal||publicCase);
    c.view.status='已结';c.view.finish=s.turn;
    if(publicCase)chronicleAdd(text);
  }
  if(publicCase&&c.target!=='player'&&inCourt(c.target)&&inCourt(c.by))
    link(c.by,c.target,result==='反制'?'查实':result==='议和'?'议和':'结怨',row.title,true);
}
function fileCase(c){
  const a=actorName(c.by),b=actorName(c.target),row=OFFENCES[c.topic];
  c.step=3;c.next=state.turn+2;c.filed=state.turn;
  if(!c.knows.includes(c.target))c.knows.push(c.target);
  learn(c,'递状',a+'具名指称'+b+row.harm+'。两旬后覆核，尚未定案。',true);
  Object.assign(c.view,{status:'待审',filed:true,due:c.next});
  joinCurrent(c);
}
function ruleCase(c){
  const s=state,a=actorName(c.by),b=actorName(c.target),row=OFFENCES[c.topic];
  const force=new Set(c.aides.filter(id=>inCourt(id)&&!npcLifeRestricted(s.npcs[id],s))).size+(c.warned?1:0)+(c.guarded?1:0);
  const publicCase=true;
  let examined=c.submitted||c.judge==='verify'||c.opposed||c.answer?.lodged||force>=2;
  if(c.judge==='verify'&&c.view.proof.length>=2){
    awardMerit('核清'+row.title);s.heardTruth=true;
  }
  const filer=s.npcs[c.by],clerk=s.clerks[c.topic];
  const scrutiny=c.numeric?force*4+clerk.caution+clerk.trust+
    (c.target==='player'?Math.floor(wisdomOf(s)/20):s.npcs[c.target].motive.caution)+
    (filer.repute<25?2:0)-filer.authority-clerk.greed:0;
  if(c.judge==='bury'){
    // 当事人另递的实证不会随批文消失。前来对证、联署或副本都增加复核的可能。
    const review=examined||(c.numeric?scrutiny>=6||c.original:dice()<within(Flow.discover+force*.12+(c.truth?.23:0),0,1));
    if(!review){
      closeCase(c,'搁置','你批了暂缓。内务府退回了呈词，双方都未受处分。',{publicCase});
      changeRelation(c.by,-4,-3);
      npcMemoryAdd(c.by,'你压下了她具名递交的呈词。');
      return;
    }
    examined=true;
    const seal=!!auditAuthority();
    delete s.palaceOffice;giveUpCourtFeast(s,FEAST_ME);changeRelation('皇帝',-4);
    brief('内务府另调了原件，驳回你暂缓的批文。'+(seal?'核查印信已经收回。':''));
    learn(c,'覆核','暂缓的批文已被驳回，改由内务府依原件裁处。',true,'',false);
  }
  const exposure=!c.truth&&c.forged&&(examined||(c.numeric?scrutiny>=6:dice()<Flow.discover+force*.12));
  // 原件足以翻案时保留匣子。只有即将错判的那一次才触发，沿用同一次裁决的抽取结果。
  const mistaken=!exposure&&c.forged&&!examined&&(c.numeric?scrutiny<=1&&filer.repute>=30:dice()<Flow.exposure);
  const sealed=mistaken&&c.target==='player'&&spendGuard('藏锋匣');
  if(exposure||sealed){
    if(sealed)learn(c,'护身','你从藏锋匣中取出封好的'+row.counter+'，递到堂上核对。匣子已经用掉。',true);
    const text=a+'递上的'+row.receipt+'与'+row.counter+'不符。'+c.clerk+'承认受托改过凭据，'+b+'的嫌疑已清。';
    closeCase(c,'反制',text+penalty(c.by,'forged',row.value+2,text,c.id),{publicCase});
    c.view.reprimanded=true;
    if(c.submitted||c.opposed){
      if(c.judge!=='verify')awardMerit('辨出假凭');
      s.provedForgery=true;
    }
  }else if(c.truth&&c.original||mistaken){
    const text=c.truth?DOCKET_LINES[c.topic].compare+'经核，'+b+row.harm+'。':
      '经手人坚持凭据无误，内务府照状作了处分。';
    const before=rulingSnapshot(s,c.target);
    const paid=penalty(c.target,c.truth?'actual':'unproven',row.value,text,c.id);
    recordRuling(s,c,before);
    if(c.truth){
      npcLifeCredit(s.npcs[c.by].lifeArc,'查实'+row.title,c.id);
      s.npcs[c.by].fear=within(s.npcs[c.by].fear+2);
    }
    closeCase(c,'得手',text+paid,{publicCase});
  }else{
    closeCase(c,'驳回',a+'指称'+b+row.title+'，现有凭据不足，未予处分。',{publicCase});
    s.npcs[c.by].repute=within(s.npcs[c.by].repute-2);
  }
}
function advanceCase(c){
  const s=state,n=s.npcs[c.by],row=OFFENCES[c.topic];
  if(c.closed)return;
  if(!inCourt(c.by)||!activeParty(c.target))return closeCase(c,'归档','当事人已不在宫中，原案封存。');
  if(c.next>s.turn){
    if(c.filed===s.turn-1&&c.step===3&&!c.answer)answerCharge(c);
    return;
  }
  c.trail.push({turn:s.turn,step:c.step});
  c.next=s.turn+1;
  if(c.step===0){
    if(n.silver<Flow.bribe&&!c.truth)return closeCase(c,'撤告','经手人没有再收到查账的帖子。');
    const k=s.clerks[c.topic];
    c.response=clerkIntent(c);summaryCount('clerk.'+c.response);
    c.step=1;
    if(c.response==='agree'){
      if(c.truth)c.original=true;
      else{
        n.silver-=Flow.bribe;k.silver+=Flow.bribe;c.forged=true;
      }
      if(observed(c.by))learn(c,'眼线',actorName(c.by)+'私下见过'+k.name+'。两人谈的内容无人听全。',true);
    }else if(c.response==='warn'){
      c.warned=true;c.knows.push(c.target);
      if(c.target==='player'||affinity(c.target)>=30||observed(c.target))
        learn(c,'经手人',k.name+'说，'+actorName(c.by)+'曾来打听'+row.receipt+'。',true);
      if(c.target!=='player'&&!c.truth)link(c.target,c.by,'结怨','得知对方正在搜集凭据');
    }
    return;
  }
  if(c.step===1){
    const support=consorts().filter(id=>id!==c.by&&id!==c.target&&PalaceBonds.pair(s,c.target,id)?.ally);
    if(c.warned&&support.length){
      const helper=weighted(support,id=>1+Math.max(0,PalaceBonds.leaning(s,id,c.target)));
      const r=situation(helper,c.target),h=s.npcs[helper];
      const abandon=within(Flow.allyRefusal+(h.motive.cold-h.motive.honor)*.05-r.debt*.08+
        (situation(helper,c.by).ally?.25:0)+(r.threat>20?.14:0),.02,.88);
      if(npcLifeRestricted(h,s)||h.silver<2){
        ledger(helper,'未赴',c.target,'未能到场作证');
      }else if(dice()<abandon||r.trust<0){
        link(helper,c.target,'背弃','未按约作证',false);
      }else{
        h.silver-=2;
        if(!c.knows.includes(helper))c.knows.push(helper);
        if(!c.aides.includes(helper))c.aides.push(helper);
        link(helper,c.target,'作证','请内务府核对'+row.book,true);
      }
    }
    if(!c.original&&!c.forged){
      const access=n.authority>0||n.silver>=2;
      if(access&&c.truth){
        if(!n.authority)n.silver-=2;
        c.original=true;
      }else return closeCase(c,'失败','查不到第二份凭据，事情没有再往下办。');
    }
    if(c.warned&&!c.truth&&c.aides.length&&n.motive.caution>=4)
      return closeCase(c,'撤告','递状的人在具名前收回了帖子。');
    c.step=2;
    if(c.view)learn(c,'传闻','听说有人正在整理'+row.book+'，尚未正式递状。');
    return;
  }
  if(c.step===2){
    if(settlePetition(c))return;
    if(c.guarded&&!c.truth&&n.motive.caution>=4)return closeCase(c,'撤告','得知副本已经封存，递状人收回了帖子。');
    return fileCase(c);
  }
  ruleCase(c);
}
function tidyCourt(s){
  const exited=id=>id!=='player'&&!inCourt(id);
  clearCounsel(s);CourtCircles.sync(s);releasePass(s);
  if(s.glimpses)s.glimpses=s.glimpses.filter(x=>!exited(x.a)&&!exited(x.b));
  for(const pair of Object.values(s.npcLife.bonds||{}))if(pair.ids.some(exited)){
    pair.ally=false;delete pair.agreement;pair.owed=[0,0];pair.retired=true;
    for(const id of pair.ids)delete s.npcs[id]?.lifeArc?.ties?.[pair.ids.find(x=>x!==id)];
  }
  for(const c of s.cases)if(!c.closed){
    c.aides=c.aides.filter(id=>!exited(id));
    if(c.view)c.view.aides=c.view.aides.filter(id=>!exited(id));
    if(exited(c.by)||!activeParty(c.target))closeCase(c,'归档','有关人物已退出六宫，此案归档。');
  }
  for(const d of s.disputes)if(exited(d.a)||exited(d.b))d.used=true;
  for(const n of Object.values(s.npcs))if(n.spy&&npcStoryExit(s,n.name,n))n.spy.active=false;
  for(const x of [...s.jobs,...s.appointments,...s.letters,...s.plans]){
    if(!['pending','booked','draft'].includes(x.status))continue;
    if(x.aides)x.aides=x.aides.filter(id=>!exited(id));
    if([x.target,x.actor,x.helper].some(id=>id&&s.npcs[id]&&npcStoryExit(s,id))){
      x.status='cancelled';brief('相关人物已退场，'+x.title+'不再办理。');
    }
  }
}
function exitCourt(id,reason){
  const s=state,n=s.npcs[id];
  requireGame(n&&inCourt(id)&&['已故','离宫','废后'].includes(reason));
  const name=actorName(id);
  n.status=reason;n.authority=0;
  delete n.allied;
  if(n.spy)n.spy.active=false;
  if(s.caller===id)delete s.caller;
  for(const v of Object.values(s.clerks))if(v.favor===id)v.favor='';
  for(const h of s.heirs){
    if(h.raisedBy===id)h.raisedBy='尚宫局';
    if(h.growth?.visitor===id){
      delete h.growth.visitor;delete h.growth.realName;
      heirRecord(h,name+'不再来探望。');
    }
  }
  if(reason==='已故'){n.dead=true;n.lifeArc.dead=true}
  delete n.lifeArc.pregnancy;
  syncPalaceRoster(s,id);tidyCourt(s);
  const msg=reason==='废后'?name+'被废，中宫出缺。':name+(reason==='已故'?'病逝。':'获准离宫。');
  chronicleAdd(msg);brief(msg,id);
}
// 永久退出时立即清理。查案仍按每一桩目前的实际资格复核。
hooks.turn.push(s=>{
  for(const c of s.cases)advanceCase(c);
  for(const c of s.cases)if(c.closed&&c.view)s.caseArchive.unshift(c.view);
  s.caseArchive=s.caseArchive.slice(0,18);
  for(const [id,r] of Object.entries(s.rulings||{})){
    if(s.turn-r.turn<6||s.caseArchive.some(v=>v.id===id)||s.plans.some(p=>p.source===id&&['draft','pending'].includes(p.status)))continue;
    delete s.rulings[id];
  }
  s.cases=s.cases.filter(c=>!c.closed);
  s.evidence=s.evidence.filter(p=>s.cases.some(c=>c.id===p.id)||s.caseArchive.some(c=>c.id===p.id));
  simulatePalace(s);
  for(const id of consorts()){
    const n=s.npcs[id],spy=n.spy;
    if(!spy?.active||spy.since>=s.turn)continue;
    spy.risk=within((spy.risk||6)+npcSpyRiskGrowth(spy),0,95);
    if(dice()*100<spy.risk){
      spy.active=false;spy.exposed=true;changeRelation(id,-8,-6);brief(actorName(id)+'发现了你布下的眼线。',id,'眼线');continue;
    }
    const seen=n.ledger.findLast(r=>r.turn===s.turn&&['献艺','变卖'].includes(r.kind));
    if(seen)brief(actorName(id)+'身边传话，'+seen.detail+'。',id,'眼线');
  }
});
