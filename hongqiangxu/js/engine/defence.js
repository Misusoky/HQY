'use strict';
// 具名后、覆核前的一旬，受指控者才有机会回应。交到堂上的副本留在卷中，不进入玩家的证物栏。
// 消息只能引用本人供认、真正交到堂上的文件及署名。私下求援失败只有当事双方记住。
function answerCharge(c){
  const s=state,id=c.target,by=c.by,a=s.npcs[by],m=s.npcs[id],w=Flow.reply;
  if(c.closed||c.answer||id==='player'||!inCourt(by)||!inCourt(id)||c.filed!==s.turn-1||c.step!==3)return;
  if(npcLifeRestricted(m,s)||m.lastAction===s.turn||c.judge==='verify'||c.submitted||c.opposed)return;
  const o=OFFENCES[c.topic],d=situation(id,by),v=m.motive;
  const charge=n=>n.authority?0:w.copyCost;
  const able=n=>!npcLifeRestricted(n,s)&&n.lastAction!==s.turn&&n.silver>=charge(n);
  const ready=[];
  if(!c.truth){
    for(const other of consorts(s)){
      if([id,by].includes(other)||c.aides.includes(other)||!able(s.npcs[other]))continue;
      const back=situation(other,id);
      if(back.ally||back.debt||back.tie>=8||back.aligned&&back.trust>0)
        ready.push({other,weight:1+back.debt*w.debt+(back.ally?w.allied:0)+Math.max(0,back.trust+back.tie)});
    }
  }
  const options=[{action:'等候',weight:w.wait+(d.higher?v.caution*2:0)+(d.scarce?w.costPressure:0)}];
  if(!c.truth&&able(m)){
    options.push({action:'调据',weight:w.copy+v.caution*w.prudence+m.authority*w.office+
      Math.max(0,-d.tie)+Math.min(8,v.honor+v.ambition)});
  }
  if(ready.length)options.push({action:'托人',weight:w.ask+v.honor*w.loyalty+(d.scarce?w.costPressure:0)});
  // 确实多取过钱物的人可以提出折银补交。双方各自作决定，先拦掉已批、已审的卷宗。
  if(c.truth&&m.silver>=o.value&&!c.peace&&!c.judge&&!c.view.heard&&!npcLifeRestricted(a,s))
    options.push({action:'请和',weight:w.settle+v.mercy*w.mercy+v.honor*w.loyalty+(d.ally?w.allied:0)});
  // 同一案号单独抽取，玩家翻看卷宗不影响当事人的选择。
  const cursor={random:marketHash(s.seed+'/答辩/'+c.id+'/'+c.filed)};
  const pick=list=>weighted(list,r=>r.weight,()=>drawNumber(cursor));
  const answer=c.answer={action:pick(options).action,turn:s.turn};
  summaryCount('answer.'+answer.action);
  if(answer.action==='等候')return;
  m.lastAction=s.turn;
  if(answer.action==='请和'){
    const r=situation(by,id),t=a.motive;
    const yes=pick([{weight:w.accept+t.mercy*w.mercy+t.honor*w.loyalty+Math.max(0,r.trust+r.tie)+
      (r.ally?w.allied:0)+r.debt*w.debt,yes:true},
      {weight:w.refuse+t.envy*w.envy+t.ambition*2+Math.max(0,-r.tie)}]).yes;
    ledger(id,'请和',by,'提出将'+o.resource+'折银缴还');
    if(!yes){
      link(by,id,'回绝','不愿撤下呈词');return;
    }
    a.lastAction=s.turn;m.silver-=o.value;answer.refund=o.value;
    closeCase(c,'议和',actorName(id)+'将多支的'+o.resource+'折作'+o.value+'两银子缴回。'+
      actorName(by)+'收回了呈词。双方在原簿上署名，此事到此为止。',{publicCase:true});
    return;
  }
  let who=id;
  if(answer.action==='托人'){
    who=pick(ready).other;
    const n=s.npcs[who],r=situation(who,id),other=situation(who,by),t=n.motive;
    const help=pick([{weight:w.help+t.honor*w.loyalty+Math.max(0,r.trust)+r.debt*w.debt+(r.ally?w.allied:0),yes:true},
      {weight:w.decline+t.caution*w.prudence+t.cold*2+(other.ally?w.allied:0)+Math.max(0,other.trust-r.trust)}]).yes;
    answer.asked=who;
    if(!c.knows.includes(who))c.knows.push(who);
    if(!help){
      link(who,id,r.ally?'背弃':'回绝','没有替对方调取'+o.counter);
      summaryCount('answer.推辞');return;
    }
    n.lastAction=s.turn;
    link(who,id,'作证','将'+o.counter+'交到堂上',true);
  }
  const cost=charge(s.npcs[who]);
  s.npcs[who].silver-=cost;
  Object.assign(answer,{lodged:true,cost,who});
  const name=actorName(who);
  ledger(who,'调据',by,'把'+o.counter+'交到堂上');
  learn(c,'当堂递交',name+(cost?'付了'+cost+'两抄送的工钱':'凭职分调卷')+'，把'+o.counter+'送到堂上，请求与'+o.receipt+'对照。',true);
  summaryCount('answer.送达');
}

// 递和帖只开口说情，头两步仍要等经手人回话。到能递状时才问双方，未谈妥不能扣账。
function settlePetition(c){
  const s=state,w=Flow.reply,row=OFFENCES[c.topic],a=c.by,b=c.target,n=s.npcs[a],m=personal(b);
  if(!c.peace||c.closed||c.filed||c.step!==2||c.mediation)return false;
  const receipt=c.mediation={turn:s.turn},cost=c.truth?row.value:0;
  if(!c.knows.includes(b))c.knows.push(b);
  function assent(id,other){
    if(id==='player')return true;
    const person=s.npcs[id],t=person.motive,r=situation(id,other);
    if(npcLifeRestricted(person,s)||person.lastAction===s.turn)return false;
    const trust=affinity(id)+person.trust;
    const yes=w.accept+t.mercy*w.mercy+t.caution*w.prudence+(r.ally?w.allied:0)+
      r.debt*w.debt+Math.max(0,r.trust+r.tie)+Math.max(0,trust)/2;
    const no=w.refuse+t.envy*w.envy+t.ambition*2+Math.max(0,-r.tie)+Math.max(0,-trust)/2;
    const chance={random:marketHash(s.seed+'/和帖/'+c.id+'/'+id)};
    return drawNumber(chance)*(yes+no)<yes;
  }
  receipt.plaintiff=assent(a,b);receipt.respondent=m.silver>=cost&&assent(b,a);
  if(!receipt.plaintiff||!receipt.respondent){
    learn(c,'回帖','和帖送到两边，没能谈拢。',true);return false;
  }
  n.lastAction=s.turn;
  if(b!=='player'){
    m.lastAction=s.turn;link(a,b,'议和','重核原单，撤回呈词',true);
  }
  m.silver-=cost;receipt.returned=cost;
  joinCurrent(c,true);
  closeCase(c,'议和','原单已经核过。'+(cost?actorName(b)+'把多领的'+row.resource+'折作'+cost+'两银子缴回。':'')+
    actorName(a)+'答应不再追诉。',{reveal:true});
  return true;
}
