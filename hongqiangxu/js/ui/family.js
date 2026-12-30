'use strict';
function factOfIllness(n,s=state){
  if(n.pulse?.turn===s.turn)return n.pulse.text;
  const report=n.sightings?.findLast(x=>x.source==='近况'&&s.turn-x.turn<3);
  return report?report.text+'（'+relativeTurn(report.turn)+'）':'';
}
function aidMedications(s=state){
  return s.inventory.filter(it=>it.crafted&&it.category==='药'&&it.craftFx==='recovery'&&giftAllowed(it));
}
function medicineOptions(id){
  const s=state,seen=factOfIllness(s.npcs[id]);
  if(!seen||!inCourt(id)||!['home','hospital'].includes(s.at)||s.scene)return '';
  const meds=aidMedications();
  return cap('探病')+para(seen)+
    (hereToday('aidItem/'+id)?para('本旬已经送过药了。','note'):
    meds.length?stack(meds.map(it=>cmd('送去'+it.name,'careGift',[id,it.uid],'请对方自行决定是否收下'))):
    para('手作制药时，具有调养功效的药可以送去。','note'));
}
panes['诊治']=(tab='请脉')=>{
  const s=state,h=hospitalState(),c=hospitalCare(),med=HOSPITAL_TREATMENT,exam=h.examined===s.turn;
  const head=sections('诊治',['请脉','六宫脉案','旧案'],tab);
  if(tab==='旧案')return head+(h.records.map(r=>entryRow(r.title+(r.doctor?' · '+r.doctor:''),r.text,null,r.time||'')).join('')||empty('尚无脉案。'));
  if(tab==='六宫脉案')return head+para('太医院收着各宫的脉案，每查一人需付 '+HOSPITAL_PULSE_FEE+' 两。','note')+
    consortPulseChoices().filter(id=>s.npcs[id].known).map(id=>{
      const pulse=s.npcs[id].pulse,seen=pulse?.turn===s.turn;
      return entryRow(actorName(id),pulse?relativeTurn(pulse.turn)+' · '+pulse.text:'尚未查阅',
        ()=>UI.openSheet('查脉案',id),seen?'已查':'›',faceMark(id),{tag:'pulse-file'});
    }).join('');
  const pg=pregnancyDiagnosed(s)?s.pregnancy:null;
  let out=head+facts(['气血',c.qi+' / '+c.cap],['近况',s.protagonist.health||'康健'],pg&&['胎象',pg.health])+
    (exam?para(c.advice):'')+group(cmd(exam?'本旬已请脉':'请太医诊脉','health',['examine'],'',{disabled:exam}),
      cmd('领药调养','health',['treat'],h.treated===s.turn?'本旬已领':effort(0,med.silver),
        {disabled:!exam||!c.gain||s.protagonist.silver<med.silver||h.treated===s.turn}));
  if(h.review&&!h.review.done)out+=cmd(h.review.title,'health',['review'],s.turn<h.review.due?relativeTurn(h.review.due):'已经可以复诊',{disabled:s.turn<h.review.due});
  const q=h.case;
  if(!q)return out;
  out+=cap(HOSPITAL_CASE.title,q.stage==='closed'?'已更正':'待核查');
  if(q.stage==='clue')out+=para('同一笔领药记录，原簿和抄本上的日子相差一旬。')+
    group(Object.entries(hospitalCaseOptions()).map(([k,v])=>cmd(v.label,'health',[k],effort(v.cost)+' · '+(v.wait?'下旬回话':'当面核对'),
      {disabled:s.energy<v.cost})));
  else{
    const row=HOSPITAL_CASE.routes[q.route];
    if(q.due>s.turn)out+=para('已托人'+row.label+'，'+relativeTurn(q.due)+'来听回话。');
    else out+=para(row.proof)+(q.stage==='closed'?'':cmd('把更正条交给院判','health',['closeCase']));
  }
  return out;
};
panes['查脉案']=id=>{
  const s=state;
  UI.label(actorName(id)+' · 脉案');
  return speechHead(id,personBond(id))+(s.npcs[id].pulse?.turn===s.turn?'':cmd('请太医取出脉案','health',['pulse',id],
    effort(0,HOSPITAL_PULSE_FEE),{disabled:s.protagonist.silver<HOSPITAL_PULSE_FEE}))+medicineOptions(id);
};
function childNotices(s=state){
  return heirMine(s).flatMap(h=>{
    const request=heirFamilyRequest(h);
    if(request)return [{child:h,text:request.text}];
    if(heirLeafReady(h))return [{child:h,text:h.name+'想商量做叶谱的事。'}];
    if(heirLeafAvailable(h))return [{child:h,text:h.name+'的叶谱可以收尾了。'}];
    return [];
  });
}
function childLabel(h){
  const n=heirAgeOf(h,state.turn);
  return [h.gender,n?n+'岁':'未满周岁',h.health||''].filter(Boolean).join(' · ');
}
function doorToNursery(){
  if(state.scene)return '';
  const s=state;
  return s.at==='home'?cmd('去庭院','go',['courtyard'],'从庭院进皇嗣居所'):s.at==='courtyard'?
    cmd('去皇嗣居所','go',['nursery']):s.at!=='nursery'?para('回到住处，从庭院可去皇嗣居所。','note'):'';
}
panes['皇嗣']=()=>{
  const s=state,mine=heirMine(s),others=s.heirs.filter(h=>!mine.includes(h)&&!heirExit(s,h)&&s.npcs[h.mother]?.known);
  const pg=pregnancyDiagnosed(s)?s.pregnancy:null;
  return (pg?cap('孕中',pg.health)+para(hospitalCare().advice):'')+cap('膝下',mine.length+' 人')+
    (mine.length?mine.map(h=>entryRow(h.name,childLabel(h),()=>UI.openSheet('教养',h.id),
      heirFamilyRequest(h)?'来问':'›',faceMark(h.name),{tag:'child'})).join('')+doorToNursery():empty('眼下没有由你抚养的孩子。'))+
    (others.length?cap('各宫子女')+others.map(h=>entryRow(h.name,childLabel(h),null,actorName(h.mother),faceMark(h.name))).join(''):'');
};
function privateCare(h){
  const request=heirFamilyRequest(h),g=h.growth||{},leaf=g.leaf;
  let out=request?cap('孩子来问')+para(request.text):'';
  out+=cap('亲近')+group(heirFamilyActList(h).map(([k,a])=>{
    const why=heirFamilyStatus(h,k);
    return cmd(a.label+(k===request?.kind?' · 应约':''),'familyTime',[h.id,k],why||effort(a.cost),{disabled:!!why});
  }));
  if(heirLeafReady(h))out+=cap('叶谱')+para(h.name+'想把这几回描的树叶装订成册，问你能不能再请'+actorName(g.visitor)+'来陪着做。')+
    group(cmd('请她来','leaves',[h.id,'yes']),cmd('这回不请了','leaves',[h.id,'no']));
  else if(leaf)out+=cap('叶谱',leaf.done?'已装订':'未完')+para(leaf.summary)+(leaf.done?para(leaf.finished):para(leaf.reply))+
    (!leaf.done?(heirLeafAvailable(h)?cmd('帮孩子把叶谱装订好','leaves',[h.id,'finish']):
    leaf.turn===state.turn?para('约好下旬再看。','note'):cmd('亲自陪孩子贴落叶','leaves',[h.id,'takeOver'],effort(10))):'');
  return out;
}
function schoolWork(h){
  const s=state;
  return cap('课业',h.teacher?h.teacher.name+' · '+(h.growth?.lessons||0)+'课':'自行教导')+
    group(HEIR_ACTIONS.map(a=>{
      const info=heirLessonStatus(h,a);
      return cmd(a.label,'upbring',[h.id,a.k],info.young?a.min+'岁起':info.capped?'已满':info.why||effort(info.cost),{disabled:!!info.why});
    }))+
    cap('延请先生','只留一席')+para('请先生后，相应功课有专人教导。改聘时须另付束脩，授课次数重新记。','note')+
    stack(Object.entries(HEIR_TEACHERS).map(([id,t])=>{
      const young=heirAgeOf(h,s.turn)<heirTeacherAge(t),current=h.teacher?.kind===id;
      return cmd(t.name+' · '+t.label,'tutor',[h.id,id],current?'已聘':young?heirTeacherAge(t)+'岁起':effort(0,t.silver),
        {pressed:current,disabled:current||young||s.protagonist.silver<t.silver});
    }));
}
function visitsFor(h){
  const s=state,g=h.growth||{},who=heirVisitor(h),contact=heirContacts(h).filter(id=>affinity(id)>=20&&g.visitor!==id);
  const guest=g.visitor,used=s.turn===g.lastVisit;
  const here=g.visits?.find(v=>v.who===who&&v.realName===g.realName);
  return (guest?cap('常来探望',actorName(guest))+
    para(who?'来过 '+(here?.count||0)+' 回，描过 '+(here?.drawings||0)+' 张叶子。':'她眼下不便相见。')+
    group(who&&cmd('请她来坐坐','childVisitor',[h.id,'visit'],used?'本旬已相邀':'',{disabled:used}),cmd('收回许可','childVisitor',[h.id,''])):'')+
    cap(guest?'另请旁人':'准人探望')+para('六宫中好感至少二十，且当下有空的妃嫔可以常来。','note')+
    (contact.map(id=>entryRow(actorName(id),personBond(id),()=>UI.run('childVisitor',[h.id,id]),'准许',faceMark(id))).join('')||empty('此时没有合适的人。'))+
    (g.leaf?'':para('孩子三岁后能跟来客学描叶子。描过两回，等六岁跟老翰林读过书，可以商量做本叶谱。','note'));
}
panes['教养']=(id,tab='陪伴')=>{
  const s=state,h=heirMine(s).find(c=>c.id===id);
  if(!h)return empty('眼下不能教养这位孩子。');
  UI.label(h.name);
  const blocked=heirPersonalVisitBlock(h,s),at=s.at==='nursery'&&!s.scene&&!blocked,t=h.traits;
  const g=h.growth||{};
  let out=para(childLabel(h))+facts(...HEIR_ACTIONS.map(a=>[a.cap,h[a.cap]||0]))+
    (t?tag(Array.isArray(t)?t.join('、'):t):'')+
    sections('教养',at?['陪伴','功课','探望','记事']:['陪伴','记事'],tab,[id]);
  if(tab==='记事'){
    const notes=[...(g.notes||[])].reverse(),past=[...(g.family?.memories||[])].reverse();
    return out+(past.length?cap('一起做过的事')+past.map(m=>entryRow(m.memory,m.text,null,relativeTurn(m.turn))).join(''):'')+
      cap('近况')+(notes.map(n=>entryRow(n.text,'',null,relativeTurn(n.turn))).join('')||empty('尚无记事。'));
  }
  if(!at)return out+(heirFamilyRequest(h)?para(heirFamilyRequest(h).text):'')+
    (h.teacher?para(h.teacher.name+'教授'+h.teacher.label+'。'):'')+(blocked?para(blocked,'note'):doorToNursery());
  return out+(tab==='陪伴'?privateCare(h):tab==='功课'?schoolWork(h):visitsFor(h));
};


function kinNotice(s=state){
  return !!(promotionReady(s)||s.familyHouse.request?.due<=s.turn+1||s.familyHouse.mail.some(m=>m.turn===s.turn));
}
function familyMailRows(city=false){
  return state.familyHouse.mail.filter(v=>city===(v.source==='宫外')).map(v=>
    entryRow(v.sender+' · '+v.source,v.text,null,v.time)).join('')||empty('还没有收到回音。');
}
function familyOrder(h){
  const req=h.request;
  if(req)return para('已托'+req.role+'送来'+familyAidText(req.aid)+'。'+relativeTurn(req.due)+'送达'+
    (req.fee?'，收到后付 '+req.fee+' 两。':'。'),'note');
  if(!kinReady())return para('等家中这件事有了回音，再托人找谱册或捎东西。','note');
  if(h.aidAt>state.turn)return para(relativeTurn(h.aidAt)+'可以再托家人办事。','note');
  if(!canContactHome())return para('回住处再写信，也可以回府当面托付。','note');
  const fee=familyAidCost(h),aid=familyAid(h);
  return stack(cmd(aid.label,'contact',[0,'aid'],fee?effort(fee):'有人替你跑腿',{disabled:state.energy<fee}),
    h.people.map(({role},i)=>{
      const b=familyContactBook(i);
      return b&&cmd('托'+role+'找'+b.name,'contact',[i,'book'],
        (fee?effort(fee)+' · ':'')+'交书时付 '+b.copy+' 两',{disabled:state.energy<fee||state.protagonist.silver<b.copy});
    }))+para('书册和银物送到后，隔六旬再请托。','note');
}
panes['家书']=(tab='亲眷')=>{
  const s=state,h=s.familyHouse,d=candidates('parents',s.maid),a=canContactHome(),p=promotionReady(),visit=s.at==='family';
  const header=sections('家书',['亲眷','请托','存信'],tab);
  if(tab==='存信')return header+familyMailRows();
  const waiting=kinReady()?'给家中报平安':s.events['home.'+s.familyId+'.1']?'接着回信':'拆读家书';
  const gift=p?cap('晋封贺信',p.rank)+para(h.people[0].role+'备下了'+familyAidText(FAMILY_PROMOTION_GIFTS[h.house])+'，等你回话。')+
    (a?group(cmd('请家里送进宫','congratulate',[true]),cmd('让家里留下自用','congratulate',[false])):''):'';
  if(tab==='请托')return header+gift+cap('家中请托')+(h.lead?para('书吏的线索还在手上。若听闻冒领份例，可到内务府照着线索核对存根。'):'')+familyOrder(h);
  return header+gift+cap(h.house,visit?'已回府':s.protagonist.name)+para(CR_FAMILIES[s.familyId].d)+
    (d.length&&a?cmd(visit?'当面说家事':waiting,'familyStory',[],effort(kinCost()),{cls:'ink-act accent',disabled:hereToday('parents',2)||s.energy<kinCost()}):
      !d.length&&!kinReady()?para('家里还未回信。','note'):!a?para(courtDetained()?'此时不便给家里送信。':'可在住处或回府时问候亲眷。','note'):'')+
    h.people.map(({role,bio,pending,affection},i)=>{
      const cost=visit?OUTINGS.family.cost:FAMILY_LETTER_COST;
      const off=hereToday('homeChat/'+i,2)||!visit&&pending||s.energy<cost;
      return cap(role,'亲情 '+affection)+para(bio)+(a?cmd(visit?'当面叙话':'去信问候','contact',[i,'chat'],
        pending?'信已寄出':hereToday('homeChat/'+i,2)?'刚刚问候过':effort(cost),{disabled:!!off}):'');
    }).join('');
};
function cityMeeting(at){
  const s=state,p=OLD_FRIENDS[at],a=s.familyHouse.friends[at];
  if(!p||s.at!==at)return '';
  const d=candidates('city.'+at,p.name);
  if(!d.length)return a?.stage===3?openPane('看'+p.name+'的来信','宫外故交',['信笺']):
    para('刚和'+p.name+'见过，下旬再来。','note');
  return cmd((a?'再会'+p.name:'拜会'+p.role),'friend',[at],effort(10),{disabled:s.energy<10||hereToday('cityMeet/'+at)});
}
panes['宫外故交']=(tab='故交')=>{
  const s=state,h=s.familyHouse,header=sections('宫外故交',['故交','信笺'],tab);
  if(tab==='信笺')return header+familyMailRows(true);
  return header+Object.entries(OLD_FRIENDS).map(([k,p])=>{
    const a=h.friends[k];
    if(!a)return entryRow(p.role,'未曾相识',null,moveLabel(k));
    const d=Stories.get(a.last),done=a.stage===3&&a.affection>=20,can=s.at==='home'&&!s.scene&&!courtDetained();
    const wait=a.pending?'信已寄出':s.turn<a.aidAt?relativeTurn(a.aidAt)+'再写':hereToday('cityMail/'+k,2)?'刚寄过信':'';
    return cap(a.name+' · '+p.role,'交情 '+a.affection)+para(d.title+' · '+word(d.choices[s.events[a.last].choice][0],p.name))+
      (s.at===k?cityMeeting(k):!done?para('下回去'+moveLabel(k)+'找'+p.name+'，问问后续。','note'):'')+
      (can?cmd(done?p.task:'写信问候','contactFriend',[k],wait||effort(FAMILY_LETTER_COST),{disabled:!!wait||s.energy<FAMILY_LETTER_COST}):'');
  }).join('');
};
panes['茶楼']=()=>{
  const s=state,done=s.lastTeahouseMonth===marketKey();
  return cap('听书',done?'本月听过了':'每月一回')+
    para('茶钱五两，说书人每月换一段新书。听书增长慧心。','note')+
    cmd('点茶听书','explore',[],effort(TEAHOUSE_ENERGY,TEAHOUSE_FEE),{disabled:done||s.energy<TEAHOUSE_ENERGY||s.protagonist.silver<TEAHOUSE_FEE})+
    cap('散场后')+cityMeeting('teahouse');
};
panes['出游']=()=>{
  const at=state.at,home=at==='family',cost=OUTINGS[at].cost,open=candidates(at,state.maid).length;
  UI.label(home?'回府探亲':'寺观');
  return cap(home?'家门前':'山门内外')+
    (open?cmd(home?'回家坐坐':'进殿上香','explore',[],effort(cost),{disabled:state.energy<cost}):para('近日来过了，过些日子再来。','note'))+
    (home?openPane('看望亲眷','家书'):cityMeeting(at));
};
