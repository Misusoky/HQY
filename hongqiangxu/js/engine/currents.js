'use strict';
// 各项权重均为相对值。先逐人拟可行行动，再按当旬余力和最近一次行动分配机会。
const Flow=Object.freeze({
  activity:[.24,.43,.25,.08], maxCases:3, gap:2, reconsider:1.65, revisit:5, rumor:.33, reveal:.24, allyRefusal:.12,
  monthlyIncome:.35, upkeep:5, roomCost:3, openingFee:3, bribe:5, discover:.37, file:4, protection:3,
  appeal:2, dealDelay:2, targetCooldown:8, grantFavor:4, presentationCost:4,
  consider:{rest:18,study:10,earn:6,show:6,join:5,reconcile:4,dispute:3,support:5,break:2,accuse:3,move:2},
  scale:{caution:3,mercy:3,ambition:3,envy:3,honor:2,cold:2,debt:8,office:4,weak:9},
  clerk:{agree:18,refuse:24,warn:12}, retirement:72,
  reply:{copyCost:3,wait:43,copy:7,ask:13,settle:16,accept:25,refuse:29,help:24,decline:18,
    costPressure:12,office:5,prudence:3,loyalty:4,mercy:4,envy:4,debt:10,allied:14},
  circle:12, extraSeats:3, loyalty:12, grateful:6, factionAid:5, factionTrust:3, elderHelp:3,
  neglect:3, rivalry:8, exposure:.6, privateDelay:2, failedPromise:4
});
const OFFENCES={
  cloth:{title:'冒领份例',resource:'绢料',book:'发放簿',counter:'库房存根',place:'palaceOffice',witness:'库吏',
    harm:'多领了一匹绢',innocent:'只领了一匹绢',dispute:'为最后一匹软绢争执',receipt:'领绢花押',value:6},
  rota:{title:'私换当值',resource:'夜班津贴',book:'值房轮班簿',counter:'宫门交班簿',place:'gate',witness:'门吏',
    harm:'私调了一班人',innocent:'没有更换当值的人',dispute:'为谁出人值夜起了争执',receipt:'换班签条',value:4},
  feast:{title:'挪用宴银',resource:'宴银',book:'尚仪局用度簿',counter:'小厨房收条',place:'kitchen',witness:'掌勺',
    harm:'多支了一笔宴银',innocent:'只支了原定的宴银',dispute:'为席面上该由谁出钱添菜起了争执',receipt:'支银凭条',value:8}
};
const clerks=[
  ['周顺','在库房经手绢料，欠过几笔赌债。',5,2,1],['徐兰','当值多年，最看重交班簿上的名字。',1,5,3],
  ['何嫂','在厨房做了十几年，遇见受冤的人愿意作证。',2,3,5]
];
// 周顺、徐兰、何嫂也要出场对话。优先使用本局还没发出的同职司画像，不占用下一次抽签。
const CLERK_FACES={cloth:[29,30],rota:[26,14,54,55,56,57,17],feast:[27,24,22,18]};
hooks.init.push(s=>{
  const taken=usedAvatars(s);
  s.avatarMap??={};
  s.clerks=Object.fromEntries(Object.keys(OFFENCES).map((k,i)=>{
    const [name,bio,greed,caution,mercy]=clerks[i],pool=CLERK_FACES[k];
    requireGame(s.protagonist.name!==name&&!s.npcs[name],'名字与本局经手宫人相同，请另取一个。');
    const face=AV(pool.find(x=>!taken.has(AV(x)))??pool[0]);
    s.avatarMap[name]=face;taken.add(face);
    return [k,{name,bio,greed,caution,mercy,favor:wlPick(consorts(s)),silver:wlInt(2,9),trust:0}];
  }));
  s.disputes=[];s.currentStats={};s.caseArchive=[];s.intel=[];s.strikes=0;
});
const summaryCount=k=>state.currentStats[k]=(state.currentStats[k]||0)+1;
function personal(id){return id==='player'?state.protagonist:state.npcs[id]}
function activeParty(id){return id==='player'?!courtInExile():inCourt(id)}
function ledger(id,kind,subject,detail){
  if(id==='player')return;
  const n=state.npcs[id];
  n.ledger.push({turn:state.turn,kind,subject,detail});
  if(n.ledger.length>12)n.ledger.shift();
}
function observed(id){
  const spy=state.npcs[id]?.spy;
  return spy?.active&&spy.since<state.turn;
}
function link(a,b,kind,detail,open=false){
  if([a,b].includes('player'))return;
  const s=state,ref='hqx/'+(++s.issueSeq),seen=open?'公报':'';
  const e=PalaceBonds.record(s,a,b,kind,ref,{subject:detail,open,seen});
  if(!e)return;
  e.direct=true;
  ledger(a,kind,b,detail);
  if(!PalaceBonds.secret.includes(kind))ledger(b,kind,a,detail);
  if(open)brief(PalaceBonds.describe(s,PalaceBonds.pair(s,a,b),e)+'。',a);
  else if((observed(a)||observed(b))&&!PalaceBonds.secret.includes(kind)&&dice()<Flow.discover){
    // 目击只证明这一次接触。暗中交易的内情仍不能写入宫谱。
    const text='眼线看见'+actorName(a)+'与'+actorName(b)+'在廊下交谈，没有听清说了什么。';
    brief(text,a,'眼线');
    const [one,two]=[a,b].sort();
    const list=s.glimpses??=[];
    list.unshift({ref,a:one,b:two,text,turn:s.turn});
    list.length=Math.min(32,list.length);
    e.witnessed=true;
  }
  return e;
}
function situation(a,b){
  const n=state.npcs[a],m=personal(b);
  const pair=PalaceBonds.pair(state,a,b),idx=pair?.ids.indexOf(a);
  const player=b==='player',favor=player?mlFavor(state):m.favor;
  const tie=player?affinity(a):PalaceBonds.tie(state,a,b);
  const trust=player?n.trust:pair?.trust[idx]||0;
  const shared=!!sharedResidencePalace(state,a,b);
  const aligned=!!n.faction&&n.faction===(player?state.circles?.name:m.faction);
  return {tie,trust,shared,favor,aligned,ally:player?!!n.allied:!!pair?.ally,debt:pair?.owed[idx]||0,
    past:state.disputes.findLast(x=>x.a===a&&x.b===b&&!x.used&&state.turn-x.turn<=10),
    danger:Math.max(0,(player?m.attributes.忌惮:m.fear)-n.fear),higher:courtStanding(m.rank)>courtStanding(n.rank),
    threat:Math.max(0,favor-n.favor),scarce:n.silver<Flow.upkeep*2};
}
function possibleActions(id,ids){
  const s=state,n=s.npcs[id],t=n.motive,W=Flow.consider,C=Flow.scale;
  const list=[];
  function add(type,w,b='',incident){if(w>0)list.push({type,weight:w,actor:id,target:b,incident})}
  const fall=Math.max(0,n.prevFavor-n.favor),office=n.authority,risk=n.lifeArc.penaltyUntil>s.turn;
  const skill=Math.max(...Object.values(n.skills),0);
  n.focus=risk?'避嫌':n.silver<10?'周转银钱':fall>2?'挽回宠爱':n.children.length&&t.mercy>=3?'照看孩子':
    t.ambition>3?'争取晋封':n.goal;
  add('rest',W.rest+t.caution*C.caution+t.mercy*C.mercy+(risk?45:0));
  add('study',W.study+(skill<60?9:0)+(n.focus===n.goal?9:0));
  add('earn',W.earn+(n.silver<10?26:0));
  if(risk)return list;
  if(n.silver>=Flow.presentationCost)add('show',W.show+fall*3+t.ambition*C.ambition+Math.floor(skill/12)+(n.favor<22?10:0));
  if(n.authority&&s.turn>12&&residenceOptions(s,id).length>1)add('move',W.move);
  const rivals=ids.filter(o=>o!==id&&PalaceBonds.tie(s,id,o)<-4);
  for(const b of ids){
    if(id===b)continue;
    const r=situation(id,b),m=personal(b),low=r.higher&&r.scarce;
    // 第三人的暗盟和私怨不供选目标。只能依据近来的公报。
    const publicTie=(o,kinds)=>PalaceBonds.pair(s,b,o)?.events.some(e=>
      e.open&&s.turn-e.turn<=8&&kinds.includes(e.kind));
    const sameInterest=rivals.some(o=>o!==b&&(numericRules(s)?
      publicTie(o,['相争','背弃','施压','查实']):PalaceBonds.tie(s,b,o)<-4));
    const rivalAid=numericRules(s)&&b!=='player'&&rivals.some(o=>o!==b&&
      publicTie(o,['相助','声援','作证','联署']));
    const support=W.support+r.debt*C.debt+(sameInterest?8:0)+(r.shared?4:0)+r.trust+r.tie/3+
      (r.aligned?Flow.factionAid:0)+(r.ally?Flow.elderHelp:0);
    if(b!=='player'){
      if(rivalAid&&!r.ally&&!r.debt&&r.tie>0&&r.trust<8&&t.cold>t.mercy&&
          !n.ledger.some(e=>e.kind==='离间'&&e.subject===b&&s.turn-e.turn<8))
        add('distance',t.cold*3+fall,b);
      if(r.debt&&n.silver>=3&&m.silver>=n.silver)
        add('return',support+Flow.grateful*t.honor-t.cold,b);
      if(n.silver>=3&&m.silver<n.silver&&(r.debt||r.shared||r.tie>0||sameInterest||r.aligned))
        add('support',support+t.honor*(r.debt?Flow.grateful:C.honor),b);
      if(!rivalAid&&n.silver>=2&&r.tie>=0&&(r.higher||r.shared||sameInterest||r.aligned||!r.ally&&r.tie>4))
        add('join',W.join+(low?C.weak:0)+(sameInterest?9:0)+(r.ally?0:3)+(r.aligned?Flow.factionTrust:0),b);
      if(r.ally&&(rivalAid&&r.trust<8||r.trust<3||r.threat>8||r.scarce&&r.debt||m.brokeWord===id))
        add('break',W.break+t.cold*C.cold-t.honor+Math.min(15,r.threat/2),b);
      if(r.tie<0&&PalaceBonds.admissible(s,id,b,'修好',s.turn))add('reconcile',W.reconcile+t.mercy*C.mercy+Math.min(9,r.danger/3)-t.envy,b);
    }
    // 只用本人账中的往来。旧怨会淡，盟誓和人情仍按关系网计算。
    const recent=numericRules(s)?n.ledger.filter(e=>e.subject===b&&s.turn-e.turn<=8):[];
    const hurt=recent.some(e=>['相争','背弃','施压'].includes(e.kind));
    const helped=recent.some(e=>['相助','还情','修好','作证'].includes(e.kind));
    const pressure=numericRules(s)?(hurt?8:0)-(helped?16:0)+
      (r.threat>0?Math.min(10,fall*t.envy):0)-(r.higher?t.caution:0)-
      (n.repute<20?t.caution*2:0)+(r.scarce&&r.shared?6:0):0;
    if(helped&&r.tie<0&&b!=='player'&&PalaceBonds.admissible(s,id,b,'修好',s.turn))
      add('reconcile',6+t.honor*2,b);
    const heat=pressure+t.envy*C.envy+t.ambition+Math.min(14,r.threat/2+fall)+Math.max(0,-r.tie/3)+office*C.office;
    const penalty=r.danger/5+t.caution*2+t.mercy*2+(r.ally?25:0)+(r.aligned?Flow.factionTrust:0)+Math.max(0,r.trust)+r.debt*C.debt;
    if(r.past&&s.cases.filter(x=>!x.closed).length<Flow.maxCases&&s.turn>(r.past.turn)&&
       (n.lastPlot??-10)+Flow.revisit<=s.turn&&n.silver>=Flow.openingFee&&!s.cases.some(c=>!c.closed&&(c.by===id||c.target===b))){
      add('accuse',W.accuse+heat-penalty+(numericRules(s)?t.ambition*2+(hurt?4:0):r.past.truth?18:0),b,r.past);
    }else if((!numericRules(s)||!r.ally&&!helped&&(hurt||r.tie<0||r.scarce||r.threat>3||fall>1))&&!r.past&&n.silver>=Flow.roomCost&&(r.shared||r.threat>0||r.tie<0||r.scarce||sameInterest)&&
      (b!=='player'||!(s.calmUntil>=s.turn)&&s.turn>LAYOUT_RULES.noviceTurns&&(s.lastThreat??-20)+Flow.targetCooldown<=s.turn&&!courtDetained(s))&&
      !s.disputes.some(x=>x.a===id&&x.b===b&&s.turn-x.turn<Flow.revisit)){
      add('dispute',W.dispute+(heat-penalty)/2+(r.scarce?4:0),b);
    }
  }
  return list;
}
function makeDispute(a,b){
  const s=state,n=s.npcs[a],m=personal(b),fest=festivalOf(s.time)||xunSerial(festivalSoon(s.time).time)-xunSerial(s.time)<=2;
  const topic=wlPick(fest?['feast','cloth','rota']:['cloth','cloth','rota']);
  const row=OFFENCES[topic],truth=b!=='player'&&dice()<within(.12+m.motive.cold*.05-m.motive.honor*.03,.04,.42);
  n.silver-=Flow.roomCost;
  if(truth)m.silver+=row.value;
  const x={key:'d'+(++s.issueSeq),a,b,turn:s.turn,topic,truth,used:false};
  s.disputes.push(x);
  const text=actorName(a)+'和'+actorName(b)+row.dispute+'。';
  if(b==='player'){
    s.lastThreat=s.turn;
    brief(text,a,'亲见');changeRelation(a,-4,-2);npcMemoryAdd(a,text);
  }else{
    link(a,b,'相争',row.dispute,dice()<Flow.reveal);
    if(truth)ledger(b,'私取',a,row.harm);
    if(observed(a)||observed(b))brief(text,b,'眼线');
  }
}
function npcStep(plan){
  const {type,actor:a,target:b,incident}=plan,s=state,n=s.npcs[a],m=s.npcs[b],roll=()=>dice()<Flow.reveal;
  n.lastAction=s.turn;summaryCount(type);
  switch(type){
    case 'rest':if(n.children.length)n.repute=within(n.repute+1);break;
    case 'earn':n.silver+=wlInt(3,7);ledger(a,'变卖','','典出闲置衣料');break;
    case 'study':{
      const k=CR_SKILLNAME[Profiles[n.part][2]];n.skills[k]=(n.skills[k]||0)+2;n.repute=within(n.repute+1);break;
    }
    case 'move':{
      const options=residenceOptions(s,a).filter(p=>!n.residence.startsWith(p));
      if(options.length){const msg=residenceApply(s,a,wlPick(options));if(msg)brief(msg,a)}
      break;
    }
    case 'show':{
      n.silver-=Flow.presentationCost;
      const skill=Profiles[n.part][2],value=n.skills[CR_SKILLNAME[skill]];
      const good=dice()<within(.21+(value||20)/170,.28,.91);
      n.favor=within(n.favor+(good?Flow.grantFavor:-1));
      n.repute=within(n.repute+(good?2:-1));
      const text=actorName(a)+'以'+CR_SKILLNAME[skill]+'在御前献艺，'+(good?'得了赏。':'未得赏。');
      ledger(a,'献艺','皇帝',text);
      if(roll()||observed(a))brief(text,a,'御前见闻');break;
    }
    case 'distance':link(a,b,'离间','当面提议往后分开办差',false);break;
    case 'dispute':makeDispute(a,b);break;
    case 'return':{
      // 受助者已不缺现银时，替她出三两脚钱。相应的人情只抵一笔。
      if(PalaceBonds.admissible(s,a,b,'还情',s.turn)){
        n.silver-=3;m.repute=within(m.repute+1);
        link(a,b,'还情','出三两银子，替对方办妥搬送的差事',roll());
      }
      break;
    }
    case 'support':{
      n.silver-=3;m.silver+=3;
      const due=situation(a,b).debt;
      link(a,b,due?'还情':'相助','送去三两银子应急',roll());break;
    }
    case 'join':{
      n.silver-=2;
      const pact=PalaceBonds.admissible(s,a,b,'结盟',s.turn)&&situation(b,a).trust>0;
      if(pact)link(a,b,'结盟','约定遇事先知会彼此',false);
      else link(a,b,'交好','送了两盒点心',roll());
      break;
    }
    case 'reconcile':link(a,b,'修好','先递帖认了失礼之处',roll());break;
    case 'break':link(a,b,'背弃','撤回了互保的承诺',roll());n.brokeWord=b;break;
    case 'accuse':openCurrent(a,b,incident);break;
  }
}
function simulatePalace(s){
  const ids=consorts(s).filter(id=>!s.npcs[id].poorHealth);
  for(const id of ids){
    const n=s.npcs[id];
    n.authority=residenceIsQueen(n.rank)?3:addressIsHighRank(n.rank)?1:0;
    n.children=s.heirs.filter(h=>h.mother===id).map(h=>h.id);
    if(s.time.xun==='上旬'||s.time.fastMonth)n.silver=within(n.silver+Math.round(monthlySalaryFor(n.rank)*Flow.monthlyIncome)-Flow.upkeep,0,145);
    if(s.bedchamber.last?.who===id)n.favor=within(n.favor+3);
    else if(n.favor>0&&dice()<.24)n.favor--;
  }
  // 旧事另有一次续办机会。低风险的和解、放弃同样参与抽选。
  const resumed=new Set(ids.filter(id=>s.npcs[id].lastAction===s.turn));
  keepCounsel(s,ids,resumed);
  for(const x of s.disputes){
    if(x.used||s.turn!==x.turn+Flow.gap||!ids.includes(x.a)||!activeParty(x.b)||resumed.has(x.a))continue;
    const agenda=possibleActions(x.a,[x.b]).filter(p=>['rest','reconcile','accuse'].includes(p.type));
    const decision=weighted(agenda,p=>p.weight*(p.type==='accuse'?Flow.reconsider:1));
    if(decision){npcStep(decision);resumed.add(x.a)}
    if(decision?.type==='reconcile')x.used=true;
  }
  // 人多时循人数补少量机会。仍可整旬无事，且每人至多选一次。
  const slots=weighted(Flow.activity.map((weight,i)=>({i,weight}))).i;
  const count=slots?slots+Math.min(Flow.extraSeats,Math.floor(Math.max(0,ids.length-8)/Flow.circle)):0;
  const actors=ids.filter(id=>!resumed.has(id));
  for(let i=0;i<count&&actors.length;i++){
    const id=weighted(actors,id=>Math.min(6,s.turn-(s.npcs[id].lastAction??-2)));
    if(!id)break;
    actors.splice(actors.indexOf(id),1);
    const plan=weighted(possibleActions(id,[...ids,...(!courtDetained(s)?['player']:[])]));
    if(plan)npcStep(plan);
  }
  // 先办完本旬卷宗、递状和退居，册命时才核对实缺。
  for(const id of ids)s.npcs[id].prevFavor=s.npcs[id].favor;
  s.disputes=s.disputes.filter(d=>s.turn-d.turn<20);
}
