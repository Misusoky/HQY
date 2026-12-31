'use strict';
function knownCase(id){
  const c=state.cases.find(v=>v.id===id&&v.view&&!v.closed);
  requireGame(c,'这件事尚未听说，或已经审结。');
  return c;
}
function here(id){
  requireGame(inCourt(id)&&state.npcs[id].known,'此人眼下不在宫中。');
}
commands.spy=(id,mode)=>{
  atPlace('home','liugong');
  here(id);const n=state.npcs[id],terms=npcSpyTerms(id);
  requireGame(terms&&!courtDetained(),'此处不能安插眼线。');
  if(mode==='hire'){
    requireGame(!n.spy?.active);once('spy/'+id);spend(0,terms.cost);
    const ok=dice()*100<terms.chance;
    if(ok)n.spy={active:true,since:state.turn,risk:6};
    note(ok?'有人肯替你留意来往，从下旬起传消息。':'引见的人带回了口信，值房里没人肯接这份差事。');
  }else if(mode==='pay'){
    requireGame(n.spy?.active);once('maintain/'+id);spend(0,terms.maintenance);
    n.spy.risk=Math.max(1,n.spy.risk-10);note('已付打点银。');
  }else{
    requireGame(n.spy?.active&&mode==='stop');
    n.spy.active=false;note('已让眼线抽身。');
  }
};
commands.inquire=id=>{
  atPlace('liugong','palaceOffice');
  here(id);once('inquiry/'+id);spend(8);
  const s=state,c=s.cases.find(x=>!x.closed&&(x.by===id||x.target===id)&&!x.view?.by);
  if(c){
    const row=OFFENCES[c.topic],named=observed(id)||affinity(id)>=30||!!auditAuthority();
    learn(c,'查探',named?actorName(c.by)+'曾查问'+actorName(c.target)+'的'+row.book+'。':
      '听说有人来查'+actorName(c.target)+'的'+row.book+'，说不准是谁。',named,'',false);
    return;
  }
  if(observed(id))for(const hint of s.glimpses||[]){
    if(hint.a!==id&&hint.b!==id)continue;
    const pair=PalaceBonds.pair(s,hint.a,hint.b);
    const e=pair?.events.find(x=>x.ref===hint.ref);
    if(e&&PalaceBonds.reveal(s,hint.a,hint.b,e.ref,'查探')){
      note('眼线核实了那次往来。'+PalaceBonds.describe(s,pair,e)+'。');return;
    }
  }
  const x=s.disputes.findLast(r=>r.b===id&&!r.sealed&&s.turn-r.turn<12&&!s.intel.some(i=>i.key===r.key));
  if(x){
    const text=actorName(x.a)+'和'+actorName(x.b)+OFFENCES[x.topic].dispute+'，还需核对原件。';
    s.intel.push({key:x.key,target:id,topic:x.topic,text,turn:s.turn});note(text);return;
  }
  note('只查到当值名册，没找到能印证的事。');
};
commands.trace=(id,way)=>{
  const c=knownCase(id),v=c.view,row=OFFENCES[c.topic],k=state.clerks[c.topic];
  requireGame(['book','copy','witness'].includes(way)&&!v.proof.includes(way));
  if(way==='witness')requireGame(c.step>0,'经手人还未见过查问的人。');
  const spot={book:'palaceOffice',copy:row.place,witness:'liugong'}[way];
  atPlace(spot);once('trace/'+id+'/'+way);
  spend(LAYOUT_RULES.searchCost);
  if(way==='book')learn(c,'原簿',row.book+'上'+DOCKET_LINES[c.topic].plan+'。',false,way,false);
  else if(way==='copy'){
    learn(c,'存根',row.counter+'记明，'+actorName(c.target)+row[c.truth?'harm':'innocent']+'。',false,way,false);
  }else{
    const ready=c.response==='warn'||v.proof.length>=2||k.trust>=2||!!auditAuthority();
    if(!ready){
      witnessScene(c,false);return;
    }
    const say=k.name+'私下证实，'+actorName(c.by)+(c.forged?'出过一笔银子，叫人改了凭据。':'来问过'+row.receipt+'。');
    learn(c,'证词',say,true,way,null);v.notes.at(-1).tampered=!!c.forged;
    witnessScene(c,true);
  }
};
commands.respond=(id,mode)=>{
  const c=knownCase(id),v=c.view;
  requireGame(!v[mode]&&['guarded','peace','submitted','opposed','wait'].includes(mode));
  if(mode==='wait'){v.wait=true;note('你暂且不插手。');return}
  if(mode==='peace'){
    atPlace('liugong');requireGame(v.by&&!v.filed,'不知谁要递状，或呈词已送到。');
    spend(10);note('递了说和的帖子，对方还没有回音。');
  }else{
    atPlace('palaceOffice');
    if(mode==='guarded'){
      requireGame(v.proof.includes('book'));spend(5);
      note('你请库房另封一份原簿，待审时可取。');
    }else if(mode==='submitted'){
      requireGame(v.filed&&v.proof.includes('copy')&&(v.proof.includes('book')||v.proof.includes('witness')));
      spend(10);note('书证与状纸一同送审。');
    }else{
      requireGame(v.filed&&v.proof.includes('witness')&&v.by&&v.proof.includes('copy'));
      spend(8);note('你请经手人当堂对证。');
    }
  }
  v[mode]=true;c[mode]=true;
};
commands.hearing=(id,decision)=>{
  atPlace('palaceOffice');const c=knownCase(id),v=c.view;
  requireGame(auditAuthority()&&v.filed&&c.target!=='player'&&!c.judge,'须有核查权，并回避自身案件。');
  if(decision==='summon'){
    requireGame(!v.heard);spend(10);v.heard=true;
    setScene('event','当堂问证',c.by,testimonyLines(c));
    if(!v.proof.includes('book'))learn(c,'原簿','堂上交来的'+OFFENCES[c.topic].book+'，'+DOCKET_LINES[c.topic].plan+'。',false,'book',false);
    return;
  }
  requireGame(v.heard&&['verify','wait','bury'].includes(decision));
  if(decision==='verify')requireGame(v.proof.includes('copy'),'尚缺存根。');
  c.judge=v.judge=decision;
  note('批文已交，待覆核。');
};
// 只有本人查到的争执、旧案里亲自取得且未经追究的证词，才可以另立计划。
// 不读取暗处的立案状态。有人正式具名后，凭原始争执编号并案，杜绝一事两罚。
function schemeSources(s=state){
  const known=currentViews(s).filter(v=>v.finish&&v.by&&inCourt(v.by)&&!v.spent&&!v.reprimanded&&
    v.proof.includes('witness')&&!s.plans.some(p=>p.source===v.id));
  return [...s.intel.filter(i=>!i.spent&&inCourt(i.target)),
    ...known.map(v=>({key:v.id,topic:v.topic,target:v.by,text:v.notes.find(e=>e.source==='证词')?.text,turn:v.opened,file:true}))];
}
function sealDispute(key){
  const s=state,x=s.disputes.find(x=>x.key===key);
  if(x){x.used=true;x.sealed=true}
  const clue=s.intel.find(i=>i.key===key);
  if(clue)clue.spent=true;
}
function joinCurrent(c,settled=false){
  const s=state;
  sealDispute(c.cause);
  const p=s.plans.find(p=>p.source===c.cause&&['draft','pending'].includes(p.status));
  if(!p)return;
  p.status=settled?'和解':'并案';p.caseId=c.id;
  p.result=settled?'当事人已重核过原单，不再追诉。':'同一笔用度已有呈词。两份卷宗并在一处，只审一次。';
  if(!settled){
    // 合卷只保留玩家已经到手的书证。查问领用的口供不能作改据人的证词。
    const row=OFFENCES[c.topic];
    for(const k of p.proof){
      if(k==='witness'||c.view.proof.includes(k))continue;
      const text=k==='book'?row.book+'上'+DOCKET_LINES[c.topic].plan+'。':row.counter+'上记明，'+actorName(c.target)+row[c.truth?'harm':'innocent']+'。';
      learn(c,'并案',text,false,k,false);
    }
    if(p.route==='bargain')p.result+='私下递话的事就此作罢。';
    else if(c.view.proof.length)p.result+='你可以在覆核前去内务府递交书证。';
  }
  brief(p.title+'。'+p.result,p.target,'内务府');
}
function takePriority(p){
  if(p.fromCase||p.route==='bargain')return;
  sealDispute(p.source);
  const c=state.cases.find(c=>!c.closed&&c.cause===p.source);
  if(c){
    requireGame(!c.filed,'这件事已递过状。');
    closeCase(c,'并案','你的呈词已受理，重合的查问归到同一卷里。');
  }
}
commands.plan=(route,key)=>{
  atPlace('home');requireGame(!courtDetained());
  const s=state;
  requireGame(!s.plans.some(p=>p.status==='draft'||p.status==='pending'),'手上还有一件事没办完。');
  const source=schemeSources().find(x=>x.key===key);
  requireGame(source,'这件事已经办过，或尚无可用的线索。');
  const {topic,target}=source;
  here(target);requireGame(['report','bargain','frame'].includes(route));
  const file=source.file&&currentViews().find(x=>x.id===key);
  const truth=file?file.notes.some(r=>r.source==='证词'&&r.tampered===true):s.disputes.find(d=>d.key===key&&!d.sealed)?.truth;
  requireGame(typeof truth==='boolean','原件已经散失。');
  spend(5);
  (file||source).spent=true;
  const p={id:'p'+(++s.issueSeq),target,topic,route,source:key,truth,status:'draft',turn:s.turn,
    title:actorName(target)+' · '+(file?'改动凭据':OFFENCES[topic].title),proof:file?['witness']:[],aides:[]};
  if(file){
    p.fromCase=true;
    if(file.fine!==undefined)p.appeal={claim:file.id,paid:file.fine,owner:file.target};
  }
  if(numericRules(s))p.numeric=1;
  s.plans.unshift(p);
};
function openPlan(id){
  const p=state.plans.find(x=>x.id===id&&x.status==='draft');
  requireGame(p,'此事已不在筹备中。');here(p.target);return p;
}
commands.prepare=(id,how)=>{
  const p=openPlan(id),row=OFFENCES[p.topic];
  requireGame(!p.proof.includes(how)&&!p.forged&&(p.route==='frame')===(how==='forge'));
  if(how==='forge'){
    atPlace('blackMarket');requireGame(p.route==='frame');
    spend(10,8);p.forged=true;
    note('你买了一张仿制的'+row.receipt+'。原本仍在经手处。');return;
  }
  requireGame(['book','copy','witness'].includes(how));
  atPlace({book:'palaceOffice',copy:row.place,witness:'liugong'}[how]);
  once('proof/'+id+'/'+how);spend(LAYOUT_RULES.searchCost);
  const chance=layoutSearchChance(state,p.proof.length===0);
  const delays=p.delays??={};
  if((p.numeric?p.proof.length>0&&wisdomOf(state)+skillNumber("书")/3<65+state.clerks[p.topic].caution*2:dice()*100>=chance)&&!auditAuthority()&&!planSigners(p).length&&!owns(delays,how)){
    delays[how]=state.turn;note('经手人当值未归。下旬可凭留条再取。');return;
  }
  delete delays[how];p.proof.push(how);
  const who=actorName(p.target),name=state.clerks[p.topic].name;
  const fact=how==='book'?row.book+'到手了，上面'+DOCKET_LINES[p.topic].plan+'。':p.fromCase?
    row.receipt+'上的笔迹与'+row.counter+(p.truth?'不合。经手人作证，改动出自'+who+'的授意。':'相合。没人能证明'+who+'叫人改过凭据。'):
    (how==='copy'?row.counter+'上记明，':name+'说，')+who+row[p.truth?'harm':'innocent']+'。';
  (p.records??=[]).push({text:fact,kind:how,turn:state.turn});
  if(how==='witness')planWitnessScene(p);else note(fact);
};
commands.launch=(id,action)=>{
  const p=openPlan(id);
  if(action==='drop'){p.status='撤回';note('你收回了这件事。');return}
  requireGame(action==='send'&&state.turn>p.turn,'须隔旬再递交。');
  atPlace(p.route==='bargain'?'liugong':'palaceOffice');
  requireGame(p.route==='frame'?p.forged:p.proof.includes('copy')&&p.proof.length>=2,'凭据还不齐。');
  spend(10);takePriority(p);
  if(p.route!=='bargain')state.complaints=(state.complaints||0)+1;
  p.status='pending';p.due=state.turn+Flow.dealDelay;
  note(p.route==='bargain'?'口信已带到，对方还没答复。':'呈词已送出，尚待复核。');
};
function planSigners(p,s=state){
  return p.aides.filter(id=>inCourt(id)&&!npcLifeRestricted(s.npcs[id],s)&&affinity(id)>=25&&s.npcs[id].trust>=0&&
    !PalaceBonds.pair(s,id,p.target)?.ally&&
    (!p.numeric||s.npcs[id].trust+Math.floor(affinity(id,s)/5)+s.npcs[id].motive.honor>=
      PalaceBonds.leaning(s,id,p.target)+s.npcs[id].motive.caution));
}
function remedy(s,p){
  if(!p.fromCase||!p.truth||p.forged||p.route!=='report')return '';
  s.provedForgery=true;
  const original=currentViews(s).find(v=>v.id===p.source);
  if(original)original.reprimanded=true;
  const r=p.appeal;
  if(!r||r.done)return '原案的凭据已经更正。';
  const rec=s.rulings?.[r.claim];
  requireGame(rec&&!rec.reversed&&rec.id===r.owner&&r.paid===rec.loss.silver,'案号与原处分不一致。');
  r.done=rec.reversed=s.turn;
  const loss=rec.loss;
  s.npcs[p.target].repute=within(s.npcs[p.target].repute-loss.credit);
  const victim=personal(r.owner),name=actorName(r.owner);
  let text='内务府查明原案错判，撤去了'+name+'的处分。';
  if(activeParty(r.owner)){
    if(r.paid){
      victim.silver+=r.paid;
      text+='原罚的'+r.paid+'两银子已退还。';
    }
    if(r.owner==='player'){
      victim.attributes.忌惮=within(victim.attributes.忌惮+loss.fear);
      const imperial=s.relationships[emperorRelKeyIn(s)];
      imperial.value=within(imperial.value+loss.favor,-100);
    }else{
      victim.repute=within(victim.repute+loss.repute);
      victim.fear=within(victim.fear+loss.fear);victim.favor=within(victim.favor+loss.favor);
      const a=victim.lifeArc;
      if(a.penaltyUntil===rec.turn+2&&a.lastCensure!==rec.turn)a.penaltyUntil=s.turn;
      changeRelation(r.owner,6,8);
      npcMemoryAdd(r.owner,'你出面查清旧案，替她洗清了嫌疑。');
      link(p.target,r.owner,'查实','复查旧案时查明有人改过凭据',true);
    }
  }
  if(original)original.notes.push({source:'复查',turn:s.turn,time:fmtTime(),text});
  return text;
}
// 真伪与能否办成分开。势力只取有限差额，签名只算真正到场者。
function planFinding(s,p,backing){
  const n=s.npcs[p.target],k=s.clerks[p.topic],a=s.protagonist;
  const cap=(v,max)=>Math.max(-max,Math.min(max,v));
  const craft={cloth:'女红',rota:'书',feast:'烹饪'}[p.topic];
  const ability=Math.floor(wisdomOf(s)/12)+Math.floor(skillNumber(craft,s)/20);
  const own=protagonistFactionOf(s),other=s.factions.find(f=>!f.defunct&&factionHasNpc(s,f,p.target));
  const standing=cap(courtStanding(a.rank)-courtStanding(n.rank),5)+
    cap(Math.trunc((mlFavor(s)-n.favor+mlAttr(s,'忌惮')-n.fear)/12),5)+
    cap(Math.trunc((factionPowerOf(own,s)-factionPowerOf(other,s))/24),4);
  const voice=backing.reduce((sum,id)=>{
    const h=s.npcs[id];
    return sum+2+Number(h.trust>=10)+Number(h.repute>=50)+Number(h.allied);
  },0);
  const witness=p.proof.includes('witness')?cap(k.trust+k.caution-k.greed-(k.favor===p.target?3:0),4):0;
  const resistance=n.authority*2+n.motive.caution+Math.floor(n.repute/25);
  const leverage=cap(ability,15)+standing+Math.min(9,voice)-resistance-
    Math.min(3,Math.floor((s.turn-p.turn)/5))+(npcLifeRestricted(n,s)?3:0);
  if(p.route==='frame'){
    // 疑案退回或查明作伪。任何数值都不能凭仿件处罚对方。
    return leverage+Math.min(4,Math.floor(skillNumber('书',s)/25))>=9+k.caution?'退件':'反噬';
  }
  if(!p.truth)return '落空';
  const complete=['book','copy','witness'].every(key=>p.proof.includes(key));
  if(p.route==='report')return complete||leverage+witness+(auditAuthority()?5:0)>=4?'得手':'搁置';
  if(!n.silver||n.trust<=-15||affinity(p.target,s)<-30)return '拒绝';
  const terms=leverage+witness+(complete?7:0)+cap(Math.trunc((affinity(p.target,s)+n.trust)/10),5)
    +n.motive.caution-n.motive.honor-(n.favorsOwed||0);
  return terms>=9?'得手':terms>=3?'让步':'拒绝';
}
function settlePlans(s){
  for(const p of s.plans){
    if(p.status!=='pending'||p.due>s.turn)continue;
    if(!inCourt(p.target)){p.status='cancelled';continue}
    const n=s.npcs[p.target],who=actorName(p.target),c=LAYOUT_RULES;
    const backing=planSigners(p);
    p.signed=backing;
    for(const id of p.aides)if(!backing.includes(id)){
      const text=actorName(id)+'原答应替你具名，最后没有在'+p.title+'的呈词上署名。';
      brief(text,id,'回话');npcMemoryAdd(id,text);
    }
    const aided=Math.min(c.aidLimit,backing.reduce((v,id)=>v+c.aid[affinity(id)>=60?2:affinity(id)>=40?1:0],0));
    const score=c.base+c.levels[p.forged?1:2].quality*c.qualityRate+c.proof*p.proof.length+aided-n.authority*4-n.motive.caution;
    const verified=p.route==='report'&&p.truth&&['book','copy','witness'].every(k=>p.proof.includes(k));
    const chance=verified?100:p.forged?Math.min(32,score-23):p.truth?within(score,c.min,96):0;
    const outcome=p.numeric?planFinding(s,p,backing):'';
    const success=p.numeric?['得手','让步'].includes(outcome):dice()*100<chance&&(p.route!=='bargain'||n.silver>=1);
    let text;
    if(p.route==='bargain'){
      if(success){
        const gain=Math.min(outcome==='让步'?2:6,n.silver);n.silver-=gain;s.protagonist.silver+=gain;p.received=gain;
        text=who+'送来'+gain+'两银子，请你收回手上的凭据。';if(outcome==='让步')changeRelation(p.target,-2,-5);
        else changeRelation(p.target,-5,-12);
      }else{
        text=who+(p.truth?'不肯按你提的条件私了，把口信退了回来。':'回话说愿意当面核对原件，退回了口信。');
        changeRelation(p.target,-7,-8);
      }
    }else if(outcome==='退件'){
      text='内务府要看原件，退回了呈词。';
    }else if(outcome==='搁置'){
      text='内务府要再核对'+(p.proof.includes('book')?'经手人的证词':'原簿')+'，这次没有准你的呈词。';
    }else if(success){
      text=p.title+'，内务府依呈词裁处。'+penalty(p.target,p.forged?'unproven':'actual',p.fromCase?OFFENCES[p.topic].value+2:OFFENCES[p.topic].value,p.title,p.id)+remedy(s,p);
      awardMerit('呈证核查');s.protagonist.attributes.忌惮=within(mlAttr(s,'忌惮')+3);
      changeRelation(p.target,-12,-9);
    }else{
      text=p.forged?'仿制的凭据被查出，你因诬告受罚':p.truth?'证人未能到齐，原案暂未获准':'原件未见异常，你的指控被驳回';
      const fine=(p.forged||!p.truth)?penalty('player',p.forged?'forged':'false',8,text):'';
      text+='。'+fine;changeRelation(p.target,-7,-8);
    }
    p.status=outcome||(success?'得手':'未成');p.result=text;
    brief(text,p.target,'复核');npcMemoryAdd(p.target,text);chronicleAdd(text);
    for(const h of backing)link(h,p.target,'施压','为'+p.title+'一事出面',p.route!=='bargain');
  }
  s.intel=s.intel.filter(v=>s.turn-v.turn<12&&s.disputes.some(d=>d.key===v.key));
  s.plans=s.plans.slice(0,25);
}
hooks.turn.push(settlePlans);
