'use strict';
// 承接原版 FEAST_RULES 和 giveUpCourtFeast。差事只认这一宴的宫历序号，下一场要重新排人。
function feastAvailable(id,s=state){
  const n=s.npcs[id];
  return inCourt(id,s)&&!n.courtOfficeBar&&!npcLifeRestricted(n,s)&&!residenceIsQueen(n.rank)&&
    rankScoreOf(n.rank)>=rankScoreOf(FEAST_RULES.候选位份);
}
function feastName(id,s=state){
  if(id===FEAST_ME)return '你';
  if(id===FEAST_OFFICE||id===FEAST_CLERK)return id;
  return id?actorName(id,s):'暂无';
}
function feastQualified(id,s=state){
  if(!id||id===FEAST_OFFICE||id===FEAST_CLERK)return false;
  const me=id===FEAST_ME;
  return (me?!courtDetained(s):feastAvailable(id,s))&&
    rankScoreOf((me?s.protagonist:s.npcs[id]).rank)>=rankScoreOf(FEAST_RULES.留任位份);
}
function feastCandidates(){
  const s=state,own=protagonistFactionOf(s);
  const hostile=(s.factions||[]).filter(f=>!f.defunct&&!f.player&&!f.supplyTruce&&
    (f.attitude==='敌对'||f.attitude==='压制'&&factionHostileEvidence(f,s).near>0)&&inCourt(factionLeaderKey(s,f),s));
  return consorts(s).filter(id=>feastAvailable(id,s)).map(id=>{
    const n=s.npcs[id];
    const ally=!!n.allied||factionHasNpc(s,own,id);
    const skilled=npcSkillValue(id,'棋')>=FEAST_RULES.棋艺||!!s.feastOffice?.experienced?.includes(id);
    const trusted=!relIsHatred(id)&&affinity(id)>=0&&(ally||affinity(id)>=FEAST_RULES.交情);
    // 老手即使分属对头，也可能愿意照旧例核席签。不会由此擅自改换阵营。
    const regular=skilled&&!relIsHatred(id)&&hostile.some(f=>talkFactionMember(s,f,id)&&factionLeaderKey(s,f)!==id);
    return {id,trusted,skilled,regular};
  });
}
function feastHolder(s=state){
  const id=s.feastOffice?.holder;
  return feastQualified(id,s)?id:FEAST_OFFICE;
}
function feastDelegationOffered(s=state){
  if(!festivalOf(s.time))return false;
  const key=JSON.stringify(['feast-delegation',s.protagonist.name,s.world.emperor.name,xunSerial(s.time)]);
  return hashStr(key)%100<FEAST_RULES.委托概率;
}
function feastJob(s=state){
  const job=s.feastOffice?.job;
  return job&&job.serial===xunSerial(s.time)?job:null;
}
function feastRenewal(s=state){
  const j=s.feastOffice?.last;
  return j?.offer&&j.serial===xunSerial(s.time)&&j.host===FEAST_ME&&feastQualified(FEAST_ME,s)?j:null;
}
function canPlanBanquet(s=state){
  if(!festivalOf(s.time)||courtDetained(s)||s.lastFestSerial===xunSerial(s.time))return false;
  const j=feastJob(s);
  if(j)return j.host===FEAST_ME&&!j.style;
  const host=feastHolder(s);
  if(host!==FEAST_OFFICE)return host===FEAST_ME;
  if(feastDelegationOffered(s))return true;
  // 无临时委任时，仍可凭宫务权或棋艺、交情主动请缨。
  if(officeRestrictions(s))return false;
  const trusted=consorts(s).some(id=>s.npcs[id].part==='queen'&&affinity(id,s)>=FEAST_RULES.交情);
  return !!auditAuthority(s)||skillNumber('棋',s)>=FEAST_RULES.棋艺&&(trusted||mlFavor(s)>=30);
}
function takeBanquet(host,s=state){
  const book=s.feastOffice??={};
  const fest=festivalOf(s.time);
  const job=book.job={serial:xunSerial(s.time),turn:s.turn,name:fest.name,host,temporary:host!==book.holder,
    lead:FEAST_CLERK,second:'',seats:'依原席单',refused:[],style:''};
  return job;
}
commands.feastPlan=style=>{
  const s=state;
  atPlace('palaceOffice');
  requireGame(canPlanBanquet(s),'本场已有安排，或尚未获准主理宴席。');
  requireGame(['music','thrift','seats'].includes(style));
  spend(15,style==='music'?6:0);
  const j=feastJob(s)||takeBanquet(FEAST_ME);
  j.style=style;
  if(style==='seats')j.seats='另备侧席';
  note(style==='music'?'已付六两，另请乐工加演一曲。':style==='thrift'?'裁去两道用料昂贵的菜。':'尚仪局在正席旁添设了侧席，可供副手补位。');
};
function assignBanquet(j,job,id){
  requireGame(j.host===FEAST_ME&&['lead','second'].includes(job)&&!j.refused.includes(id)&&
    id!==j.lead&&id!==j.second&&(job!=='second'||j.lead),'这一席已请过她，不能重复相邀。');
  const title=job==='lead'?'核签引座':'在侧席补位';
  if(id!==FEAST_CLERK){
    const c=feastCandidates().find(x=>x.id===id);
    requireGame(c,'此人眼下不能当差。');
    if(!c.trusted&&!(c.regular&&job==='lead')){
      j.refused.push(id);j.reply=feastName(id)+'辞了这份差事，仍按先前的安排。';
      npcMemoryAdd(id,'你请她在'+j.name+title+'，她没有答应。');
      note(j.reply);return;
    }
    const assigned=j.assignment??={};
    if(assigned[id]!==job)npcMemoryAdd(id,'答应在'+j.name+title+'。');
    assigned[id]=job;
  }
  const old=j[job];
  if(old&&old!==FEAST_CLERK&&feastAvailable(old))npcMemoryAdd(old,'你已改请旁人办理'+j.name+'的差事。');
  j[job]=id;
  j.reply=feastName(id)+(job==='lead'?'答应核签引座。':'答应做副手，照管侧席。');
  note(j.reply);
};

commands.feastDuty=(serial,action,id)=>{
  const s=state,f=festivalOf(s.time);
  requireGame(f&&serial===xunSerial(s.time)&&!courtDetained(s),'这份差事已经过期。');
  if(action==='keep'||action==='return'){
    atPlace('home','palaceOffice');
    const r=feastRenewal(s);
    requireGame(r,'已经交接过，不能再领一回。');
    r.offer=false;
    r.owner=s.feastOffice.holder=action==='keep'?FEAST_ME:FEAST_OFFICE;
    const text=action==='keep'?'你接下往后的掌宴之责。下次节宴由尚仪局先备好席单。':'你将掌宴的差事交还尚仪局。';
    chronicleAdd(text);note(text);return;
  }
  atPlace('palaceOffice');
  requireGame(s.lastFestSerial!==serial,'客人已入席。');
  if(action==='pass'){
    requireGame(canPlanBanquet(s)&&!feastJob(s)?.style,'本场已经定下主理人。');
    const deputy=feastCandidates().find(c=>feastQualified(c.id)&&!relIsHatred(c.id)&&affinity(c.id)>=0&&(c.skilled||c.trusted));
    const j=takeBanquet(deputy?.id||FEAST_OFFICE,s);
    if(deputy&&!deputy.skilled)j.lead=deputy.id;
    s.feastOffice.holder=FEAST_OFFICE;
    const text='你辞去'+j.name+'的差事，改由'+feastName(j.host)+'承办。';
    chronicleAdd(text);note(text);return;
  }
  const j=feastJob(s);
  requireGame(j&&j.host===FEAST_ME,'这份席单不由你作主。');
  if(action==='lead'||action==='second')return assignBanquet(j,action,id);
  if(action==='dismiss'){
    requireGame(j.second);
    j.reply='已请'+feastName(j.second)+'卸下副手的差事。';
    if(j.second!==FEAST_CLERK)npcMemoryAdd(j.second,'你请她卸下'+j.name+'的副手差事。');
    j.second='';
  }else{
    requireGame(['reserve','standard'].includes(action));
    const seats=action==='reserve'?'另备侧席':'依原席单';
    requireGame(j.seats!==seats);j.seats=seats;
    j.reply=action==='reserve'?'席单上已留出侧席。':'尚仪局依原席单摆席，不另备座。';
  }
  note(j.reply);
};
function feastOutcome(j){
  const people=feastCandidates();
  const ready=id=>id===FEAST_CLERK||people.some(c=>c.id===id);
  const expert=id=>id===FEAST_CLERK||people.some(c=>c.id===id&&c.skilled);
  const hostReady=j.host===FEAST_ME?!courtDetained(state):j.host===FEAST_OFFICE||feastAvailable(j.host);
  const direct=hostReady&&ready(j.lead)&&expert(j.lead);
  const rescued=hostReady&&!direct&&ready(j.second)&&j.seats==='另备侧席';
  const credit=direct?[j.lead]:rescued?[j.second]:[];
  const blame=credit.length?[]:[...new Set([j.host,...(ready(j.lead)?[j.lead]:[])])];
  const result=direct?feastName(j.lead)+'把席签同名册核过一遍，将两张放错的签子换了回来。客人都按时入席。':
    rescued?'正席漏了一签，'+feastName(j.second)+'及时把客人引到侧席，受了嘉奖。':
      '有客人拿着席签却找不到座，尚仪局赶来补席。'+blame.map(id=>feastName(id)).join('和')+'因失察受责，交还宴差。';
  return {credit,blame,result,rescued};
}

function settleFeast(s=state,attend=false){
  const j=feastJob(s),book=s.feastOffice;
  if(!j)return '';
  let outcome;
  const you=j.host===FEAST_ME;
  if(you&&!attend){
    outcome={credit:[],blame:[FEAST_ME],result:'你接了掌宴的差事却没到场，尚仪局代为收拾了席面。',missed:true};
  }else outcome=feastOutcome(j);
  const {credit,blame,result,rescued}=outcome;
  if(rescued&&feastAvailable(j.lead)&&feastAvailable(j.second)){
    // 宫宴上公开的补位可写入两人的来往，即使主角并非承办人。
    link(j.second,j.lead,'补位',j.name,true);
  }
  for(const who of credit)if(feastAvailable(who)){
    const n=s.npcs[who];
    n.repute=within(n.repute+3);n.fear=within(n.fear+1);
    npcLifeCredit(n.lifeArc,'办妥'+j.name,'banquet/'+j.serial);
    ledger(who,'宫宴',j.name,result);
    if(you)changeRelation(who,3,2);
  }
  for(const who of blame){
    if(who===FEAST_ME)changeRelation('皇帝',-2);
    else if(feastAvailable(who)){
      const n=s.npcs[who];n.repute=within(n.repute-3);
      ledger(who,'失察',j.name,result);
    }
  }
  if(you&&attend&&credit.length){
    if(j.style==='music')changeRelation('皇帝',2);
    if(j.style==='seats'&&j.seats==='另备侧席')for(const h of heirMine(s))h.affection=within((h.affection||0)+2);
    if(j.style==='thrift')s.protagonist.points+=3;
    awardMerit('主理'+j.name);
  }
  const earned=!!credit.length&&feastQualified(j.host,s);
  const offer=earned&&you&&book.holder!==FEAST_ME;
  const owner=earned&&!offer?j.host:FEAST_OFFICE;
  book.holder=owner;
  book.experienced=[...new Set([...(book.experienced||[]),...credit.filter(id=>id!==FEAST_CLERK)])];
  book.last={...j,...outcome,offer,owner};
  delete book.job;
  const text=result+(offer?' 散席后若想留任，本旬可在住处的宫务里答复。':' 往后由'+feastName(owner)+'掌宴。');
  chronicleAdd(j.name+' · '+text);
  if(!attend)(s.feastReport??=[]).push(text);
  return text;
}
// 本旬最后一次行动结束后，过历之前验收。未应留任的册子交还，任上的人下一宴沿用旧例。
function closeBanquet(s){
  if(feastJob(s))settleFeast(s,false);
  const r=s.feastOffice?.last;
  if(r?.offer){
    r.offer=false;r.owner=s.feastOffice.holder=FEAST_OFFICE;
    (s.feastReport??=[]).push('留任掌宴的事未及答复，尚仪局已收回席册。');
  }
}
function prepareFeast(s){
  for(const text of s.feastReport||[])brief(text,'','宫宴');
  delete s.feastReport;
  const book=s.feastOffice;
  if(!book||!festivalOf(s.time)||!book.holder||book.holder===FEAST_OFFICE||s.lastFestSerial===xunSerial(s.time))return;
  const id=feastHolder(s);
  book.holder=id;
  if(id===FEAST_OFFICE){brief('原来承办节宴的人不便到场，尚仪局收回宴差。');return}
  const j=takeBanquet(id,s);
  brief(j.name+'仍由'+feastName(id)+'承办。'+(id===FEAST_ME?'可到内务府另排席签，本旬记得回住处入席。':''),'','掌宴');
}
