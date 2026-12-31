'use strict';
const ProofNames={book:'原簿',copy:'存根',witness:'证词',forge:'仿制凭据'};
const PlanNames={bargain:'以据交涉',report:'具名告发',frame:'伪造凭据'};
function proofPlace(topic,which){return {book:'palaceOffice',copy:OFFENCES[topic].place,witness:'liugong',forge:'blackMarket'}[which]}
const sourceKeys=schemeSources;
function investigationList(s){
  return para('可在六宫或内务府查探。要找肯传话的人，可在住处或六宫安排。','note')+
    courtList().map(id=>{
      const n=s.npcs[id],tail=hereToday('inquiry/'+id)?'本旬已查':n.spy?.active?'已有眼线':'›';
      return entryRow(actorName(id),n.residence,()=>UI.openSheet('查探',id),tail,faceMark(id),{tag:'investigate'});
    }).join('');
}
panes['查探']=id=>{
  const s=state,n=s.npcs[id],terms=npcSpyTerms(id),hired=n.spy?.active;
  const canHire=terms&&['home','liugong'].includes(s.at)&&!courtDetained(s);
  const clues=sourceKeys().filter(x=>x.target===id),active=currentViews().filter(v=>!v.finish&&(v.target===id||v.by===id));
  if(!inCourt(id))return empty('这人已离宫。');
  return speechHead(id)+cap('打听行踪')+
    (['liugong','palaceOffice'].includes(s.at)?cmd('查问近来的争执与往还','inquire',[id],hereToday('inquiry/'+id)?'本旬已查':effort(8),{disabled:hereToday('inquiry/'+id)}):
      para('到六宫或内务府向当值的人打听。','note'))+
    cap('眼线',hired?'正替你留意':'')+
    (canHire?(hired?para('近来'+(n.spy.risk>20?'常有人盘问，恐怕瞒不了多久。':'还没人起疑。')+'打点银可让眼线暂避风头。','note')+
      group(cmd('打点','spy',[id,'pay'],effort(0,terms.maintenance),{disabled:hereToday('maintain/'+id)}),cmd('让人抽身','spy',[id,'stop'])):
      para('引见银交给跑腿的人，差事未必能谈成。','note')+
      cmd('出银引见','spy',[id,'hire'],effort(0,terms.cost),{disabled:hereToday('spy/'+id)})):
      para('可回住处或到六宫安排眼线。','note'))+
    (active.length?cap('相关案卷')+active.map(caseRow).join(''):'')+
    clues.map(i=>entryRow(i.text,relativeTurn(i.turn),()=>UI.openSheet('用计',i.key))).join('')+
    openPane('锦囊','锦囊');
};
function caseRow(v){
  const filed=v.filed&&!v.finish,next=filed?'待审 · '+relativeTurn(v.due):v.status;
  return entryRow(actorName(v.target)+' · '+OFFENCES[v.topic].title,
    v.finish?v.notes.at(-1)?.text:(v.by?'提及'+actorName(v.by):'来由未明')+'　'+(v.proof.length?'已有'+v.proof.length+'份凭据':'待查'),
    ()=>UI.openSheet('案卷',v.id),next,'',{tag:'case-file'});
}
function planRow(p){
  const status=p.status==='draft'?'筹备中':p.status==='pending'?'待复核':p.status==='cancelled'?'已中止':p.status;
  return entryRow(p.title,PlanNames[p.route]+' · '+relativeTurn(p.turn),()=>UI.openSheet('筹备',p.id),status,'',{tag:'plan-file'});
}
function privateHearing(){
  return state.romance.traces.filter(r=>r.status==='question').map(t=>{
    const p=Romance.person(state,t.person);
    return cap('有人递话',relativeTurn(t.due))+
      para('你与'+p.name+'的往来已有人报了上去，在期限前可到内务府说明。')+
      (state.at==='palaceOffice'?group(p.meetings.some(x=>!x.appointment)&&cmd('交出当差记录','explain',[t.id,'record'],effort(12)),
        cmd('承认私下往来','explain',[t.id,'admit'],effort(5))):'');
  }).join('');
}
function intrigueSheet(which,tab){
  const s=state,home=which==='布局',vs=currentViews(),old=vs.filter(v=>v.finish),open=vs.filter(v=>!v.finish);
  const plans=s.plans.filter(p=>['draft','pending'].includes(p.status)),past=s.plans.filter(p=>!plans.includes(p));
  const head=home?sections(which,['筹谋','待核','旧案'],tab):'';
  if(tab==='旧案')return head+(past.map(planRow).join('')+old.map(caseRow).join('')||empty('旧案架上尚无卷宗。'));
  if(tab==='查探')return investigationList(s);
  if(tab==='筹谋'){
    const items=sourceKeys(),lead=plans.map(planRow).join('');
    return head+lead+cap('可用的线索')+
      (items.length?items.map(i=>entryRow(actorName(i.target)+' · '+OFFENCES[i.topic].title,i.text,()=>UI.openSheet('用计',i.key),relativeTurn(i.turn))).join(''):
        empty('六宫有人为用度争执时，可留心查问。案中经手人的证词也可留下。'))+
      openPane('锦囊','锦囊');
  }
  const issues=privateHearing();
  return head+issues+(open.map(caseRow).join('')||(!issues?empty('还没有听说值得追查的事。'):''))+
    (plans.length?cap('手头的事')+plans.map(planRow).join(''):'')+
    openPane('锦囊','锦囊');
}
panes['暗流账']=()=>intrigueSheet('暗流账','待核');
panes['查探名单']=()=>investigationList(state);
panes['布局']=(tab='筹谋')=>intrigueSheet('布局',tab);
function investigationSteps(v,isPlan=false){
  const s=state,t=OFFENCES[v.topic];
  const needed=isPlan&&v.route==='frame'?['forge']:['book','copy','witness'];
  const titles={book:'调阅'+t.book,copy:'核对'+t.counter,witness:'向'+s.clerks[v.topic].name+'求证',forge:'仿制'+t.receipt};
  const family=!isPlan&&s.familyHouse.lead&&v.topic==='cloth'&&!v.proof.includes('copy');
  const lookup=family&&(s.at==='palaceOffice'?cmd('按家书所说去找存根','familyTrace',[v.id],'用去书吏的线索'):
    entryRow('家书里有副册的下落','到内务府亲自核对',null,''));
  return stack(lookup,needed.map(k=>{
    const dest=proofPlace(v.topic,k),done=v.proof.includes(k)||k==='forge'&&v.forged;
    const waited=hereToday((isPlan?'proof/':'trace/')+v.id+'/'+k);
    const cost=k==='forge'?effort(10,8):effort(LAYOUT_RULES.searchCost);
    const hint=done?'已取得':waited?'已问过':s.at===dest?cost:moveLabel(dest);
    if(done||waited||s.at!==dest)return entryRow(titles[k],'',null,hint);
    return cmd(titles[k],isPlan?'prepare':'trace',[v.id,k],hint);
  }));
}
function backingRow(v){
  return cap('一同具名的人')+(v.aides.length?v.aides.map(id=>tag(actorName(id),'good')).join(''):
    para('如有可信的人，亲自去拜访，再开口请援。','note'));
}
function judgeSteps(v){
  if(!v.filed||!auditAuthority()||v.target==='player')return '';
  if(v.judge)return para('已签批，等候复核。');
  return cap('执印审案')+(v.heard?
    group(cmd('依存根裁处','hearing',[v.id,'verify'],v.proof.includes('copy')?'':'尚缺存根',{disabled:!v.proof.includes('copy')}),
      cmd('交旁人覆核','hearing',[v.id,'wait']),cmd('压下呈词','hearing',[v.id,'bury'])):
    cmd('传人问证','hearing',[v.id,'summon'],effort(10)));
}
panes['案卷']=id=>{
  const s=state,v=currentViews().find(v=>v.id===id);
  if(!v)return empty('卷宗已归档。');
  const t=OFFENCES[v.topic],has=k=>v.proof.includes(k),clerk=s.at==='palaceOffice',reply=(label,mode,cost=0)=>
    !v[mode]&&cmd(label,'respond',[id,mode],effort(cost));
  UI.label(t.title);
  const header=entryRow(actorName(v.target),v.by?'经手查问的人是'+actorName(v.by):'还不知道是谁在查',null,
    v.finish?'已结':v.filed?relativeTurn(v.due)+'审结':'尚未递状',faceMark(v.target));
  const trail=cap('所知经过')+v.notes.map(r=>entryRow(r.text,r.source+' · '+r.time,null,'')).join('');
  if(v.finish)return header+trail+(v.proof.length?cap('存证')+v.proof.map(k=>tag(ProofNames[k])).join(''):'')+
    (sourceKeys().some(x=>x.key===id)?group(openPane('追查凭据的来历','用计',[id])):'');
  return header+trail+cap('查证','此处是'+moveLabel(s.at))+investigationSteps(v)+
    group(clerk&&has('book')&&reply('请库房封存原簿','guarded',5),
      v.by&&!v.filed&&s.at==='liugong'&&reply('递帖说和','peace',10),
      clerk&&v.filed&&has('copy')&&(has('book')||has('witness'))&&reply('送交书证','submitted',10),
      clerk&&v.filed&&has('copy')&&has('witness')&&v.by&&reply('请经手人对证','opposed',8),
      reply('暂且旁观','wait'),openPane('锦囊','锦囊',[id]))+
    ['guarded','peace','submitted','opposed'].filter(k=>v[k]).map(k=>tag(({guarded:'已请封存',peace:'已递和帖',submitted:'已交书证',opposed:'已请对证'})[k])).join('')+
    (clerk?judgeSteps(v):'')+backingRow(v);
};
panes['用计']=key=>{
  const s=state,item=sourceKeys().find(v=>v.key===key);
  if(!item)return empty('这条线索已用过。');
  const blocked=s.plans.some(p=>['draft','pending'].includes(p.status));
  return speechHead(item.target,item.file?'改动凭据':OFFENCES[item.topic].title)+para(item.text)+
    (s.at!=='home'?para('先回住处，在书案上筹划。'):blocked?para('手里另有一件事要先办妥。'):courtDetained(s)?para('禁足中，暂不便筹划。'):
      cap('择一而行',effort(5))+stack(cmd('备状告发','plan',['report',key],'拿齐证物后递交'),
        cmd('拿凭据去交涉','plan',['bargain',key],'先查存根，私下谈'),
        cmd('设局诬告','plan',['frame',key],'须出宫伪造凭据'))) +openPane('锦囊','锦囊');
};
panes['筹备']=id=>{
  const s=state,p=s.plans.find(p=>p.id===id);
  if(!p)return empty('此卷已归档。');
  const active=p.status==='draft',ready=p.route==='frame'?p.forged:p.proof.includes('copy')&&p.proof.length>=2;
  const place=p.route==='bargain'?'liugong':'palaceOffice';
  UI.label(PlanNames[p.route]);
  return cap(p.title,relativeTurn(p.turn))+
    (p.records||[]).map(r=>entryRow(r.text,ProofNames[r.kind]+' · '+relativeTurn(r.turn),null,'')).join('')+
    (p.result?para(p.result)+(p.caseId&&currentViews().some(v=>v.id===p.caseId)?group(openPane('看并案卷宗','案卷',[p.caseId])):''):p.status==='pending'?para('已递交，'+relativeTurn(p.due)+'有回音。'):!active?para(p.status==='cancelled'?'已中止。':p.status):
      Object.keys(p.delays||{}).map(k=>para(ProofNames[k]+'尚缺。'+(p.delays[k]===s.turn?'下旬可凭留条再取。':'已有留条，可以去取了。'),'note')).join('')+
      investigationSteps(p,true)+backingRow(p)+cap('递交',moveLabel(place))+
      (s.turn===p.turn?para('须等下一旬再出面。','note'):!ready?para(p.route==='frame'?'还没有仿制的凭条。':'存根之外还须一份证词或原簿。','note'):s.at!==place?para('证物已齐，可往'+moveLabel(place)+'。','note'):
        cmd(p.route==='bargain'?'私下递话':'递交呈词','launch',[id,'send'],effort(10),{cls:'ink-act accent'}))+
      group(cmd('收回此事','launch',[id,'drop']),openPane('锦囊','锦囊')));
};
panes['锦囊']=id=>{
  const s=state,v=currentViews().find(v=>!v.finish&&(!id||id===v.id)),m=s.plans.find(x=>x.status==='draft');
  let out='';
  if(v){
    const t=OFFENCES[v.topic];
    out+=cap(actorName(v.target)+'的'+t.book)+para(
      !v.proof.includes('copy')?'去'+moveLabel(t.place)+'找'+t.counter+'。'+t.book+'上'+DOCKET_LINES[v.topic].plan+'。两边对一对，才知道有没有人动过手脚。':
      !v.proof.includes('book')?'带上存根去内务府，把原簿上的数目核一遍。':
      !v.proof.includes('witness')?'到六宫找'+s.clerks[v.topic].name+'。有两份书证，经手人才好开口。':
      v.filed?'审结之前，可在内务府递交书证，也可请经手人当堂对证。':
      '原簿、存根和人证都齐了。还没递状，可以去六宫说和，也可先在内务府封存原簿。');
  }
  if(m)out+=cap(m.title)+para(m.route==='frame'?'仿制凭据要到黑市。原本还在，若被认出是假的，递状的人也要领罚。':
    '需有存根，再添原簿或证词。有信得过的妃嫔，亲自上门请她联名。隔一旬后到'+moveLabel(m.route==='bargain'?'liugong':'palaceOffice')+'递话。');
  if(!v&&!m)out+=cap('从何处入手')+para('先到六宫或内务府查探一人的近况。若有人争过份例，记下争的是什么，回到住处再看书案上的布局。')+
    para('也可以当面托付贴身宫女去问。传闻里没提到的名字，须待眼线或经手人印证。');
  return out+cap('有人递状之后')+para('原簿、两处存根、经手人口供，各有用处。自家的案子不能亲审。若想领核查的差事，可在请安时问帝或中宫。','note');
};
panes['经手人']=()=>Object.entries(OFFENCES).filter(([,r])=>r.place===state.at).map(([k,r])=>{
  const n=state.clerks[k];
  return entryRow(n.name+' · '+r.witness,'在此经管'+r.counter+'。',null,'',faceMark(n.name))+cmd('请教经手的规矩','clerk',[k],hereToday('clerk/'+k)?'本旬已问':effort(5),{disabled:hereToday('clerk/'+k)});
}).join('');


function checkPalaceWork(){
  const s=state,can=auditAuthority(),q=s.allowance?.shortfall;
  let out=cap('六宫份例',can||'尚无核查之权')+
    (q?.status==='pending'?para('本月少了'+q.name+'一份，可当面核对。')+cmd('核查短发','review',[],effort(ALLOWANCE_REVIEW_COST)):'');
  if(can){
    const taken=hereToday('manage',2),task=(label,key,coin=0)=>cmd(label,'office',[key],taken?'隔旬理事':effort(15,coin),{disabled:taken});
    out+=para('累计点过 '+(s.officeChecks||0)+' 期领用簿。','note')+
      group(task('清点各宫账册','count'),task('贴补拮据的宫室','aid',5),task('私取一笔宴银','keep'),
        action('交回宫印',()=>confirmBox('交印','交印后便不能再提审案卷，已领的宴差也一并交回。',()=>UI.run('office',['resign']),'交还')));
  }else out+=para('可请帝或中宫委任。若已查明有人伪造凭据，可据此请领差事。平日也可凭位份、交情或棋艺争取。','note');
  return out+recruitStaff();
}
function answerBanquet(){
  const j=feastRenewal();
  if(!j)return '';
  return cap('掌宴留任',j.name)+para('这席办妥了。下次节宴还由你掌管吗？若过旬未答，席册便交还尚仪局。','note')+
    group(cmd('接下席册','feastDuty',[j.serial,'keep']),cmd('交回尚仪局','feastDuty',[j.serial,'return']));
}
function banquetBoard(){
  const s=state,f=festivalOf(s.time),rule=FEAST_RULES,book=s.feastOffice,last=book?.last;
  const owner=feastName(feastHolder());
  const recent=last?cap('上一席',last.name)+para(last.result,'note'):'';
  if(!f)return para('本旬没有节宴。下一席由'+owner+'掌管。')+recent;
  const j=feastJob(),serial=xunSerial(s.time);
  let out=cap(f.name,f.scale);
  if(!feastPending()){
    if(s.lastFestSerial!==serial)return out+para('眼下不得赴宴。');
    return out+(last?.serial===serial?para(last.result):para('你已赴过宴。'))+para('下次节宴由'+owner+'掌管。','note');
  }
  if(!canPlanBanquet(s)&&j?.host!==FEAST_ME){
    if(j)return out+para('本场由'+feastName(j.host)+'承办，'+feastName(j.lead)+'核签引座。回住处可入席。');
    return out+para('本场由'+owner+'主理。你可回住处入席。')+
      para('若有尚仪局的临时委任，可直接接办。平日想请缨，须位至'+rule.候选位份+'，另有核查之权，或棋艺达到'+rule.棋艺+'且与中宫的交情或帝的宠爱达到'+rule.交情+'。','note')+recent;
  }
  const task=(label,how,name='',hint='',off=false)=>cmd(label,'feastDuty',name?[serial,how,name]:[serial,how],hint,{disabled:off});
  if(!j?.style){
    out+=para(j?'你已留任掌宴。沿用旧例可直接回住处入席，也可另作安排。':
      feastDelegationOffered()?'尚仪局来问你是否肯接办这次节宴。':'这次节宴，可以请缨。')+
      group(cmd('请乐工加演','feastPlan',['music'],effort(15,6)),cmd('裁减席面','feastPlan',['thrift'],effort(15)),
        cmd('另备侧席','feastPlan',['seats'],effort(15)),task('让旁人承办','pass'));
    if(!j)return out+para('承办后可在此请人帮忙。本旬回住处，打开宫务入席。','note');
  }
  const side=j.seats==='另备侧席';
  out+=cap('席单',({seats:'设席',music:'加演',thrift:'从简'})[j.style]||'照旧')+
    facts(['掌宴','你'],['座次',j.seats],['核签',feastName(j.lead)],['副手',feastName(j.second)])+
    (j.reply?para(j.reply):'')+para('本旬须回住处入席。熟手可以照名册引座。备好侧席、另请副手，少了席签也有人能补。','note')+
    group(task(side?'撤下侧席':'另备侧席',side?'standard':'reserve'),j.second&&task('撤下副手','dismiss'));
  const entries=[{id:FEAST_CLERK,skilled:true},...feastCandidates()];
  out+=cap('另请谁来')+para('才人及以上可以领差，中宫除外。棋艺四十以上或曾经办妥宴差的，视为熟手。交情不足，对方可能推辞。','note');
  for(const {id,skilled} of entries){
    const duty=id===j.lead?'正在核签':id===j.second?'已任副手':j.refused.includes(id)?'已推辞':'';
    const known=id===FEAST_CLERK||book.experienced?.includes(id)||s.npcs[id]?.met;
    const who=feastName(id);
    out+=entryRow(who,known?skilled?'熟手':'尚非熟手':'尚未相识',null,duty,faceMark(id));
    if(!duty)out+=group(task('请来核签','lead',id),j.lead&&task('请作副手','second',id));
  }
  return out;
}
function residenceSheet(){
  const s=state,p=s.protagonist,can=s.palaceOffice||mlFavor(s)>=30||addressIsHighRank(p.rank);
  return cap('现居',s.world.residence)+(!can?para('执掌宫务、宠爱达到三十，或晋至嫔位，便可请迁。'):
    hereToday('move',6)?para('迁居未满六旬，不便再搬。'):stack(residenceOptions(s,'player').map(palace=>{
      const folks=residenceResidents(s,palace).map(r=>r.id).filter(id=>id!=='player');
      return cmd(palace,'move',[palace],folks.length?'同住 · '+folks.map(id=>actorName(id)).join('、'):'空置');
    })));
}
panes['理事']=(tab='领差')=>{
  const names=['领差','掌宴','迁宫'];
  return sections('理事',names,tab)+[checkPalaceWork,banquetBoard,residenceSheet][names.indexOf(tab)]();
};
panes['位份']=()=>{
  const s=state,p=s.protagonist,L=rankLadder(s),target=promotionResult(L);
  const isHome=s.at==='home'&&!s.scene;
  const window=L.breakOpen?'破格':L.windowOpen?'可以请晋':L.nextWinLabel;
  const reasons=[L.full?'上一等的位号暂满。':'',L.crownBlocked?'中宫尚有人。':'',L.block,L.breakNote,courtInExile(s)?'冷宫不议晋封。':''].filter(Boolean).join(' ');
  return entryRow(LifeEndings.rank(s),s.world.residence,null,'月俸 '+monthlySalaryFor(p.rank)+' 两',faceMark('me'))+
    (L.next?cap('下一级 · '+(L.grade||L.next),window)+
      para('四项中须达成 '+L.need+' 项，现有 '+L.met+' 项。满足多项时可以越级，仍须看各宫实缺。','note')+
      L.items.map(r=>entryRow(r.label,r.ok?'已达成':'尚差 '+(r.need-r.have),null,r.have+' / '+r.need)).join('')+
      (reasons?para(reasons,'note'):'')+
      (L.canPush&&target?(isHome?cap('请晋 · 选择位号')+group(courtPromotionOptions(s,target).map(name=>
        cmd('请封'+name,'promote',[name],'',{cls:'ink-act accent'}))):para('条件已足，回住处后可请晋。')):''):
      para(LifeEndings.crowned(s)?'你已是六宫之主。':'当下已无更高的空位。'))+
    cap('月例与用度')+allowanceLine();
};
function allowanceLine(){
  const q=state.allowance,short=q?.shortfall;
  return para(allowanceDue()?'本月尚未领取。':'本月已领 '+q.silver+' 两。','note')+
    (short?.status==='pending'?para('少了'+short.name+'一份，可往内务府核查。'):short?.status==='recovered'&&!allowanceDue()?tag(short.name+'已补齐','good'):'');
}
function homeNews(){
  const s=state,r=rankLadder(s),fest=festivalOf(s.time);
  return (s.circles.invitation?para('有派系帖子待答，见宫谱的派系。','note'):'')+childNotices(s).map(({child:h,text})=>entryRow(h.name,text+' · 庭院皇嗣居所',null,'',faceMark(h.name))).join('')+
    (pendingVisitor(s)?para('门外有'+actorName(pendingVisitor(s).id)+'来访，可回住处接见。','note'):'')+
    (r.canPush?para('本旬可请晋，点顶栏位份查看。','note'):'')+
    (feastPending()?para(fest.name+'：本旬可赴宴。','note'):'')+
    (s.allowance?.shortfall?.status==='pending'?allowanceLine():'')+
    (promotionReady(s)?para('家族有贺信，见宫谱的家族。','note'):'')+
    (currentViews(s).some(v=>!v.finish)||s.plans.some(p=>['draft','pending'].includes(p.status))?para('尚有案卷待核，回书案查看布局。','note'):'')+
    (s.romance.traces.some(r=>r.status==='question')?para('内务府有人问及私下往来。','note'):'');
}
function palaceDaily(){
  const s=state,d=can=>({disabled:!can});
  return homeNews()+(s.at!=='home'?para('回住处可抄经、休息。','note'):cap('日常')+
    group(cmd('抄经','idle',['copy'],effort(10),d(!hereToday('copy'))),
      cmd('小憩','idle',['nap'],'',d(!hereToday('nap')&&s.energy<100)),
      exploration('home')));
}
function palaceInvites(){
  return (socialCalendar()||empty('暂无待赴的约或待办的委托。'))+
    openPane('书匣','书信',[],state.mail.length+' 封来信');
}
function palaceAuthority(){
  return cap('宫权',auditAuthority()||'未领宫务')+
    para('领差、掌宴、迁宫及拨人，均在内务府办理。','note');
}
function palaceFeast(){
  const f=festivalOf(state.time);
  return (feastPending()?cap(f.name,f.scale)+para(feastJob()?.host===FEAST_ME?'这次由你承办。':'本旬可赴宴。')+
    (state.at==='home'?cmd('入席','feast'):para('请回住处入席。')):answerBanquet()||empty('本旬没有待办的节宴。'));
}
function palaceSchedule(){
  const s=state,m=requestedFastPace(s);
  return cap('宫历',fmtTime())+para(paceStatusText(s))+
    group(cmd('每月两旬','pace',[false],'',{pressed:!m,disabled:!m}),cmd('整月快进','pace',[true],'',{pressed:m,disabled:m}))+
    para('下个月开始生效。整月快进时，原本按旬结算的部分数值翻倍。有私帖在身，须先赴约或撤回。','note');
}
function decorateRoom(){
  const s=state;
  return group(...DECOR_ROOMS.map(r=>{
    const owned=s.decor.unlocked.includes(r.id),now=s.decor.current===r.id;
    const caption=now?'正在用':owned?'换上':r.cost+' 两';
    return action('<img src="'+htmlAttr(assetURL(r.thumb))+'" alt=""><span>'+esc(r.name)+'</span>',()=>{
      const go=()=>UI.run('decor',[r.id],{close:true});
      if(owned)go();else confirmBox('布置 · '+r.name,'付 '+r.cost+' 两银，日后可随时换用。',go,'布置');
    },{cls:'ink-act room-sample',raw:true,pressed:now,disabled:now,hint:caption,tag:'decor'});
  }));
}
panes['宫务']=(tab='行事')=>{
  const homeOnly=fn=>()=>state.at==='home'?fn():para('回到住处后办理。','note');
  const show={行事:palaceDaily,承宠:homeOnly(nightPlan),邀请:palaceInvites,宫权:palaceAuthority,装潢:homeOnly(decorateRoom),宴席:palaceFeast};
  if(tab==='历法')return palaceSchedule();
  if(!show[tab])tab='行事';
  return sections('宫务',Object.keys(show),tab)+show[tab]();
};
panes['状态']=(tab='属性')=>{
  const s=state,p=s.protagonist,a=p.attributes,fam=CR_FAMILIES[s.familyId],main=MAIN_LINES[s.mainLine.id];
  if(tab==='近况'||tab==='身世')tab='属性';
  const header=entryRow(p.name,LifeEndings.rank(s)+' · '+p.age+'岁',null,s.world.residence,faceMark('me','close-face'))+
    sections('状态',['属性','才艺','孕事'],tab);
  if(tab==='才艺')return header+SKILL_POOL.map(k=>entryRow(CR_SKILLNAME[k]||k,skillNumber(k)?'造诣 '+skillNumber(k):'未入门',
    ()=>UI.openSheet('才艺详情',k),'›')).join('');
  const care=hospitalCare(),preg=s.pregnancy;
  if(tab==='孕事')return header+facts(['孕率',a.孕率+'%'])+
    (preg?.confirmed?tag('孕'+preg.month+'月 · 胎象'+preg.health,'good'):para('尚无确诊孕事。','note'));
  return header+facts(['精力',s.energy+' / 100'],['体质',care.qi+' / '+care.cap],['才华',a.才华],['外貌',a.外貌],['宠爱',mlFavor(s)],['知心',mlIntimacy(s)],
    ['忌惮',a.忌惮],['功绩',s.rankProg.merit||0],['月俸',monthlySalaryFor(p.rank)+' 两'],['银两',p.silver],['积分',p.points])+
    (courtDetained(s)?tag(courtInExile(s)?'冷宫':'禁足','warn'):'')+
    (auditAuthority()?tag('执掌份例核查','good'):'')+para(care.advice+restAdvice(s),'note')+
    cap(fam.k)+para(fam.d)+cap('入宫时的心愿',main.name)+para(main.wish)+
    para(s.mainLine.openingBuff||main.buff,'note')+para(main.longBuff,'note')+cap('入宫以来',LifeEndings.tenure(s));
};
