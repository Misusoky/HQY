'use strict';
const ALLOWANCE_REVIEW_COST=5;
commands.review=()=>{
  const s=state,ledger=s.allowance,short=ledger?.shortfall,meta=CRAFT_MATERIALS[short?.name];
  atPlace('palaceOffice');
  requireGame(!courtDetained()&&short?.status==='pending'&&xunSerial(s.time)<=short.due&&meta,'没有可核对的短发。');
  spend(ALLOWANCE_REVIEW_COST);
  craftPushItemTo(s,{name:short.name,count:1,note:'本月份例',usable:false,pawnable:true,src:'内务府',mat:true,matKind:meta.kind,matTier:meta.tier,matTags:meta.tags});
  short.status='recovered';
  if(ledger.month===short.month){
    const row=(ledger.materials??=[]).find(x=>x.name===short.name);
    if(row)row.count++;else ledger.materials.push({name:short.name,count:1});
  }
  note('经手人对过单子，补交了'+short.name+'一份。');
};
commands.clerk=topic=>{
  requireGame(owns(OFFENCES,topic));atPlace(OFFENCES[topic].place);
  const s=state,k=s.clerks[topic];
  once('clerk/'+topic);spend(5);k.trust=Math.min(5,k.trust+1);
  setScene('event','核对经手人',k.name,CLERK_TALK[topic][Math.min(k.trust,3)-1]);
};
function requestOffice(q){
  const s=state,id=q.actor,isEmperor=id==='皇帝';
  requireGame((isEmperor||s.npcs[id]?.part==='queen')&&!auditAuthority(s)&&!courtDetained(s));
  once('askOffice',3);
  const ok=s.provedForgery||addressIsHighRank(s.protagonist.rank)&&affinity(id)>=25||
    skillNumber('棋')>=40&&affinity(id)>=30&&rankScoreOf(s.protagonist.rank)>=rankScoreOf('才人');
  if(!ok)return sayBack(q,isEmperor?'先办成一桩能叫各宫信服的事。要是有人拿假凭据冤枉人，你就把原件找来。':
    '要管份例，得能看懂旧账。你若查出有人改了凭据，带证人来，本宫便可荐你。');
  s.palaceOffice={name:'份例核查',staffing:isEmperor?'御前裁定':'中宫委任',delegated:true,since:s.turn};
  chronicleAdd('你受命核查六宫份例。',[id]);
  sayBack(q,isEmperor?'朕准了。查到自己宫里，记着回避。':'这方印给你，往后你就可以去调各宫的原簿了。|*中宫将核查份例的印交给了你。');
}
commands.office=mode=>{
  atPlace('palaceOffice');
  const s=state;
  requireGame(auditAuthority());
  if(mode==='resign'){
    delete s.palaceOffice;giveUpCourtFeast(s,FEAST_ME);note('份例簿和宫印已交回。');return;
  }
  once('manage',2);spend(15);
  const n=consorts().filter(id=>s.npcs[id].silver<12).sort((a,b)=>s.npcs[a].silver-s.npcs[b].silver)[0];
  if(mode==='aid'){
    requireGame(n,'眼下无人急需贴补。');spend(0,5);s.npcs[n].silver+=5;
    changeRelation(n,4,4);ledger(n,'受助','player','得银五两');awardMerit('贴补用度');
    note('你拿出五两私银，替'+actorName(n)+'补足了这月的用度。');
  }else{
    requireGame(mode==='count'||mode==='keep');
    if(mode==='keep'){
      s.protagonist.silver+=OFFENCES.feast.value;
      const who=wlPick(consorts());
      addPlayerOffence(who,'feast');
      note('你在支出簿上添了一笔，另取了八两宴银。经手处留有收条。');
    }else{
      s.protagonist.points+=2;
      s.officeChecks=(s.officeChecks||0)+1;
      if(s.officeChecks%3===0)awardMerit('核齐三期领用簿');
      note('各宫的发放簿都已点齐。'+(n?actorName(n)+'的余银不多了。':''));
    }
  }
};
function addPlayerOffence(by,topic){
  const s=state;
  requireGame(inCourt(by));
  const x={a:by,b:'player',topic,key:'r'+(++s.issueSeq),turn:s.turn,used:false,truth:true};
  s.disputes.push(x);ledger(by,'争执','player',OFFENCES[topic].dispute);
  changeRelation(by,-6,-4);
}
function officeRestrictions(s){
  return rankScoreOf(s.protagonist.rank)<rankScoreOf(FEAST_RULES.候选位份)||courtDetained(s);
}
commands.feastPlan=style=>{
  const s=state;
  atPlace('palaceOffice');
  const f=festivalOf(s.time);
  requireGame(f&&!officeRestrictions(s)&&!s.feastOrder&&s.lastFestSerial!==xunSerial(s.time));
  const trusted=consorts().some(id=>s.npcs[id].part==='queen'&&affinity(id)>=FEAST_RULES.交情);
  requireGame(auditAuthority()||skillNumber('棋')>=FEAST_RULES.棋艺&&(trusted||mlFavor(s)>=30),'尚未获准主理宴席。');
  requireGame(['music','thrift','seats'].includes(style));
  spend(15,style==='music'?6:0);
  s.feastOrder={turn:s.turn,style,fest:f.name};
  (s.feastOffice??={}).holder=FEAST_ME;
  note(style==='music'?'另请乐工加演一曲。':style==='thrift'?'裁去两道用料昂贵的菜。':'各宫照位次入席，另外给年幼的皇嗣备了小桌。');
};
commands.feast=()=>{
  const s=state,f=festivalOf(s.time),k=xunSerial(s.time);
  atPlace('home');
  requireGame(f&&s.lastFestSerial!==k&&!courtDetained(s),'本旬没有尚未出席的节宴。');
  s.lastFestSerial=k;Wardrobe.rememberFeastLook(s,f,k);
  const a=s.protagonist.attributes;
  a.忌惮=within(a.忌惮+paceDelta(1));
  const actor=occupyingQueen(s)||'皇帝';
  if(s.feastOrder?.turn===s.turn){
    const style=s.feastOrder.style;
    if(style==='music')changeRelation('皇帝',2);
    if(style==='seats')for(const h of heirMine(s))h.affection=within((h.affection||0)+2);
    if(style==='thrift')s.protagonist.points+=3;
    awardMerit('主理'+f.name);
    s.feastOrder.kept=true;
  }
  chronicleAdd('你出席了'+f.name+'。');
  const d=selectTale('feast',actor);
  if(d)present(d,'feast',actor,{at:'feast'});
  else setScene('feast',f.name,actor,'*各宫依次入席，尚仪局来问，你可愿在席间献艺？',{at:'feast'});
  commentAttire(s,actor,true);
};
function performArt(q,k,pieceId){
  const s=state,id=q.actor,p=s.protagonist,fest=q.mode==='feast'?festivalOf(s.time):null;
  requireGame(ART_SKILLS.includes(k)&&skillNumber(k)>0&&!skillRestriction(s,k),'这门才艺现在不能献。');
  const pc=pieceId&&s.repertoire?.find(x=>x.id===pieceId&&x.skill===k);
  requireGame(!pieceId||pc&&['琴','歌','舞'].includes(k),'曲目不合。');
  const serial=xunSerial(s.time);
  once(fest?'festTalent':'perform/'+id);spend(focusEnergyCost('献艺'));
  const bonus=pc?Math.max(0,WORK_QUALITIES.indexOf(pc.quality))*2+Math.floor(pc.mastery/15):0;
  const great=fest?.scale==='大宴',score=skillNumber(k)+wlInt(-12,12)+(great?5:0)-(s.energy<25?8:0)+bonus;
  const tier=score>=85?3:score>=60?2:score>=38?1:0;
  if(pc){pc.perfCount++;pc.lastPerfSerial=serial}
  if(fest){
    s.lastFestPerfSerial=serial;
    p.attributes.忌惮=within(p.attributes.忌惮+paceDelta([-1,0,1,2][tier]));
    changeRelation('皇帝',[-1,0,1,3][tier]);
    p.silver+=paceDelta([0,0,great?10:6,great?20:12][tier]);
    p.points+=paceDelta([0,0,1,3][tier]);
    if(tier===3)Achievements.grant(s,'feast');
    if(tier>=2){
      const pool=Dressing.ornaments.filter(o=>tier===3||o.tier!=='珍罕');
      const missing=pool.filter(o=>!s.inventory.some(it=>it.name===o.name));
      const gift=wlPick(missing.length?missing:pool);
      if(gift){
        const it={...Dressing.stock(gift.name),count:1,src:'御赐',note:'御赐 · '+fest.name+'献艺',pawnable:false};
        addToInventory([it],{receipt:{npc:'皇帝',reason:fest.name+'献艺',proof:gift.name}});
        note('御赐'+gift.name+'。');
      }
    }
  }else changeRelation(id,[0,1,3,4][tier],tier>=2?1:0);
  const title=pc?.name||CR_SKILLNAME[k];
  chronicleAdd('你在'+(fest?fest.name:actorName(id)+'面前')+'展示了'+title+'。',[id]);
  if(q.mode==='night')return sayBack(q,lampPerformance(k,tier));
  sayBack(q,'*'+ART_RESPONSE[k][tier<1?0:1]+'|*'+(fest?FEAST_RESPONSE[tier]:actorName(id)+PRIVATE_RESPONSE[tier]));
}
hooks.turn.push(s=>{
  if(s.feastOrder){
    if(!s.feastOrder.kept){changeRelation('皇帝',-2);brief('你接了掌宴的差事却没到场，尚仪局代为收拾了席面。')}
    if(!s.feastOrder.kept||rankScoreOf(s.protagonist.rank)<rankScoreOf(FEAST_RULES.留任位份))giveUpCourtFeast(s,FEAST_ME);
    delete s.feastOrder;
  }
});
