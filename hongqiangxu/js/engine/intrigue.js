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
  const pair=Object.values(s.npcLife.bonds||{}).find(p=>p.ids.includes(id)&&p.events.some(x=>x.witnessed&&!p.seen.some(e=>e.ref===x.ref)));
  if(pair&&observed(id)){
    const e=pair.events.findLast(x=>x.witnessed&&!pair.seen.some(r=>r.ref===x.ref));
    if(!PalaceBonds.secret.includes(e.kind)&&e.kind!=='结盟'){
      e.open=true;PalaceBonds.reveal(s,...pair.ids,e.ref,'亲见');note('你查明了那次往来的缘由。'+PalaceBonds.describe(s,pair,e));return;
    }
  }
  const x=s.disputes.findLast(r=>r.b===id&&s.turn-r.turn<12&&!s.intel.some(i=>i.key===r.key));
  if(x){
    const text=actorName(x.a)+'和'+actorName(x.b)+OFFENCES[x.topic].dispute+'，还需核对原件。';
    s.intel.push({key:x.key,target:id,topic:x.topic,text,turn:s.turn});note(text);return;
  }
  note('只查到当值名册，没找到能印证的事。');
};
commands.trace=(id,way)=>{
  const c=knownCase(id),v=c.view,row=OFFENCES[c.topic],k=state.clerks[c.topic];
  requireGame(!v.proof.includes(way));
  const spot={book:'palaceOffice',copy:row.place,witness:'liugong'}[way];
  atPlace(spot);once('trace/'+id+'/'+way);
  spend(LAYOUT_RULES.searchCost);
  if(way==='book')learn(c,'原簿',row.book+'上有'+actorName(c.target)+'的签名，记的是原定份额。',false,way,false);
  else if(way==='copy'){
    learn(c,'存根',row.counter+'记明，'+actorName(c.target)+row[c.truth?'harm':'innocent']+'。',false,way,false);
  }else{
    requireGame(c.step>0,'经手人还未见过查问的人。');
    const ready=c.response==='warn'||v.proof.length>=2||k.trust>=2||!!auditAuthority();
    if(!ready){
      note(k.name+'只肯报自己的班次，须先拿到两份书证，或请有权核查的人来。');return;
    }
    const say=k.name+'愿意作证，'+actorName(c.by)+(c.forged?'出过一笔银子，叫人改了凭据。':'来问过'+row.receipt+'。');
    learn(c,'证词',say,true,way,false);v.notes.at(-1).tampered=!!c.forged;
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
    setScene('event','当堂问证',c.by,[
      {who:'',text:actorName(c.by)+'指称'+actorName(c.target)+OFFENCES[c.topic].title+'。经手人是'+c.clerk+'。'},
      {who:c.by,text:'这张呈词上有我的名字。请把经手的人也叫来，问清楚东西是怎么过手的。'},
      {who:c.target,text:c.truth?'簿子上的数目我认。后来领了多少，须查另一处的底单。':'我只领过原定的那一份。若有人说我多领，请把原件拿来。'},
      {who:'',text:'经手人报上当值的日子，交来一份'+OFFENCES[c.topic].book+'。'}
    ]);
    if(!v.proof.includes('book'))learn(c,'原簿','堂上交来原簿，记着原定的份额。',false,'book',false);
    return;
  }
  requireGame(v.heard&&['verify','wait','bury'].includes(decision));
  if(decision==='verify')requireGame(v.proof.includes('copy'),'尚缺存根。');
  c.judge=v.judge=decision;
  note('批文已交，待覆核。');
};
// 玩家只能从实际发生的争执或拿到的证物开始。伪造是显式选择，不能改变原始事实。
commands.plan=(route,key)=>{
  atPlace('home');requireGame(!courtDetained());
  const s=state;
  requireGame(!s.plans.some(p=>p.status==='draft'||p.status==='pending'),'手上还有一件事没办完。');
  const clue=s.intel.find(x=>x.key===key&&!x.spent);
  const file=currentViews().find(x=>x.id===key&&x.proof.includes('witness')&&x.by&&!s.plans.some(p=>p.source===key));
  requireGame(clue||file);
  const topic=clue?.topic||file.topic;
  const target=clue?.target||file.by;
  here(target);requireGame(['report','bargain','frame'].includes(route));
  const truth=clue?s.disputes.find(d=>d.key===key)?.truth:file.notes.some(r=>r.source==='证词'&&r.tampered===true);
  requireGame(typeof truth==='boolean','原件已经散失。');
  spend(5);if(clue)clue.spent=true;
  s.plans.unshift({id:'p'+(++s.issueSeq),target,topic,route,source:key,truth,status:'draft',turn:s.turn,
    title:actorName(target)+' · '+(file?'改动凭据':OFFENCES[topic].title),proof:file?['witness']:[],aides:[]});
};
function openPlan(id){
  const p=state.plans.find(x=>x.id===id&&x.status==='draft');
  requireGame(p,'此事已不在筹备中。');here(p.target);return p;
}
commands.prepare=(id,how)=>{
  const p=openPlan(id),row=OFFENCES[p.topic];
  requireGame(!p.proof.includes(how)&&!p.forged);
  if(how==='forge'){
    atPlace('blackMarket');requireGame(p.route==='frame');
    spend(10,8);p.forged=true;
    note('你买了一张仿制的'+row.receipt+'。原本仍在经手处。');return;
  }
  requireGame(['book','copy','witness'].includes(how));
  atPlace({book:'palaceOffice',copy:row.place,witness:'liugong'}[how]);
  once('proof/'+id+'/'+how);spend(LAYOUT_RULES.searchCost);
  const chance=layoutSearchChance(state,p.proof.length===0);
  if(dice()*100>=chance&&!auditAuthority()&&!p.aides.length&&!p.retry){
    p.retry=true;note('经手人当值未归。下旬可凭留条再取。');return;
  }
  p.retry=false;p.proof.push(how);
  const fact=how==='book'?'取到原簿，仍须核对经手处的存根。':p.truth?'所查之事有据可循。':'现有凭据表明，对方没有犯这桩过错。';
  p.finding=fact;note(fact);
};
commands.launch=(id,action)=>{
  const p=openPlan(id);
  if(action==='drop'){p.status='撤回';note('你收回了这件事。');return}
  requireGame(action==='send'&&state.turn>p.turn,'须隔旬再递交。');
  atPlace(p.route==='bargain'?'liugong':'palaceOffice');
  requireGame(p.route==='frame'?p.forged:p.proof.includes('copy')&&p.proof.length>=2,'凭据还不齐。');
  spend(10);
  if(p.route!=='bargain')state.complaints=(state.complaints||0)+1;
  p.status='pending';p.due=state.turn+Flow.dealDelay;
  note(p.route==='bargain'?'口信已带到，对方还没答复。':'呈词已送出，尚待复核。');
};
function settlePlans(s){
  for(const p of s.plans){
    if(p.status!=='pending'||p.due>s.turn)continue;
    if(!inCourt(p.target)){p.status='cancelled';continue}
    const n=s.npcs[p.target],who=actorName(p.target),c=LAYOUT_RULES;
    const backing=p.aides.filter(id=>inCourt(id)&&affinity(id)>=25&&!PalaceBonds.pair(s,id,p.target)?.ally);
    const aided=Math.min(c.aidLimit,backing.reduce((v,id)=>v+c.aid[affinity(id)>=60?2:affinity(id)>=40?1:0],0));
    const score=c.base+c.levels[p.forged?1:2].quality*c.qualityRate+c.proof*p.proof.length+aided-n.authority*4-n.motive.caution;
    const chance=p.forged?Math.min(32,score-23):p.truth?within(score,c.min,96):0;
    const success=dice()*100<chance;
    let text;
    if(success&&p.route==='bargain'){
      const gain=Math.min(6,n.silver);n.silver-=gain;s.protagonist.silver+=gain;
      text=who+'送来'+gain+'两银子，请你收回手上的凭据。';changeRelation(p.target,-5,-12);
    }else if(success){
      text=p.title+'，内务府依呈词裁处。'+penalty(p.target,p.forged?'unproven':'actual',6,p.title);
      awardMerit('呈证核查');s.protagonist.attributes.忌惮=within(mlAttr(s,'忌惮')+3);
      changeRelation(p.target,-12,-9);
    }else{
      text=p.forged?'仿制的凭据被查出，你因诬告受罚':p.truth?'证人未能到齐，原案暂未获准':'原件未见异常，你的指控被驳回';
      if(p.forged||!p.truth)penalty('player',p.forged?'forged':'false',8,text);
      text+='。';changeRelation(p.target,-7,-8);
    }
    p.status=success?'得手':'未成';p.result=text;
    brief(text,p.target,'复核');npcMemoryAdd(p.target,text);chronicleAdd(text);
    for(const h of backing)link(h,p.target,'施压','在'+p.title+'一案里具名',true);
  }
  s.intel=s.intel.filter(v=>s.turn-v.turn<12&&s.disputes.some(d=>d.key===v.key));
  s.plans=s.plans.slice(0,25);
}
hooks.turn.push(settlePlans);
