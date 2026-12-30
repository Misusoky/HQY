'use strict';
// 读书、启蒙、凭书进阶、求师共用原本的才艺键、天赋上限和慧心累计。
commands.book=(action,id)=>{
  const s=state,L=libState(s);
  atPlace('library');
  if(action==='seek'){
    requireGame(L.lastSearchTurn!==s.turn,'本旬已翻过书目。');
    const pool=libUnseenBooks(L);
    requireGame(pool.length,'书架上的书都已翻过。');spend(LIB_SEARCH_COST);
    L.lastSearchTurn=s.turn;
    const b=wlPick(pool);L.justFound=b.id;
    (b.category?L.classicsRevealed:L.revealed).push(b.id);
    note('寻得'+(b.category?'《'+b.name+'》':b.name)+'。'+b.desc);
    return;
  }
  if(action==='classic'){
    const b=LIB_CLASSICS.find(x=>x.id===id),issue=libraryReadingIssue(s,L);
    requireGame(b&&L.classicsRevealed.includes(id)&&!L.classicsRead.includes(id)&&!issue,issue||'不能再读此册。');
    spend(LIB_CLASSIC_COST);L.classicsRead.push(id);L.lastReadTurn=s.turn;
    addWisdom(s,paceDelta(LIB_CLASSIC_WISDOM));note(b.desc);
    return;
  }
  const b=libBook(id);
  requireGame(b);
  if(action==='return'){
    requireGame(id===L.borrowed);
    L.borrowed=null;note('归还了'+b.name+'。');return;
  }
  const plan=libraryBookPlan(s,L,b);
  requireGame(['copy','read','borrow'].includes(action)&&!plan[action],plan[action]||'此时不能借读。');
  if(action==='copy'){
    spend(LIB_COPY_COST,b.copy);L.owned.push(id);if(plan.borrowed)L.borrowed=null;
    note('抄本已收进你的书匣。');
  }else if(action==='borrow'){
    L.borrowed=id;note(b.name+'借到本旬结束。');
  }else{
    spend(LIB_READ_COST);L.lastReadTurn=s.turn;
    const gain=paceDelta(plan.key?1:wlInt(...plan.intro));
    growSkill(b.skill,gain);
    note('你研读了'+b.name+'。'+(plan.key?'重读孤本，这回看懂了前人的注解。':CR_SKILLNAME[b.skill]+'已经入门。'));
  }
};
function lessonIssue(id,k,s=state){
  const n=s.npcs[id];
  if(!meetingPlace(id,s)||!n.known||!ART_SKILLS.includes(k)||!dialogueActorAvailable(s,id)||courtDetained(s))return '现在无法登门求师。';
  if(skillRestriction(s,k))return skillRestriction(s,k);
  if(skillKeyIn(s.protagonist.skills,k))return '这门才艺已经入门。';
  if(affinity(id,s)<SKILL_TEACH_BOND)return '交情尚浅。';
  if(npcSkillValue(id,k)<=SKILL_TEACH_MIN)return '对方还不够精熟。';
  return '';
}
commands.teacher=(id,k)=>{
  const s=state,reason=lessonIssue(id,k);
  requireGame(!reason,reason);
  atPlace(meetingPlace(id,s));
  once('teach/'+id);spend(focusEnergyCost('求师'));
  const n=s.npcs[id],skill=CR_SKILLNAME[k];
  if(dice()>.35+affinity(id)/150&&!n.refusedTeaching?.includes(k)){
    (n.refusedTeaching??=[]).push(k);
    setScene('event','登门求师',id,'*'+actorName(id)+'今日不得空，约你改日再来。',{at:meetingBackdrop(id)});return;
  }
  growSkill(k,wlInt(5,10));
  n.favorsOwed=(n.favorsOwed||0)+1;
  npcMemoryAdd(id,'你登门求教'+skill+'，欠下一份人情。');
  setScene('event','初习'+skill,id,'*'+actorName(id)+'应允教你'+skill+'。'+LESSON_DETAIL[k]+'|*这门才艺已经入门。你欠下了一份人情。',{at:meetingBackdrop(id)});
};
function miniSession(kind,key,plan){
  // 小游戏先立项，抽题和奖励各用一条随机序列。重开未完的一局仍是这道题。
  const s=state,id=s.rev+1;
  const seed=marketHash(s.seed+'|'+s.turn+'|'+s.random+'|'+kind+'|'+key+'|'+(s.miniCounts?.[key]||0));
  s.mini={id,kind,key,plan,seed,at:s.at,turn:s.turn};
}
commands.train=(k,mode='solo',teacher='')=>{
  if(k==='骑射'){
    atPlace('polo');const issue=ridingPracticeIssue(state);requireGame(!issue,issue);
    return miniSession('ride',k,{mode:'solo'});
  }
  atPlace('home');
  if(k==='烹饪'){
    requireGame(mode==='book'&&libHeldBook(state,k),'烹饪需持食谱，或移步小厨房。');
    const cost=focusEnergyCost('才艺修习')-practiceScentDiscount('book');spend(cost);
    const before=skillNumber(k);
    requireGame(before>0,'先下厨或读谱入门。');
    growSkill(k,paceDelta(skillGainAtBook(before,libHeldBook(state,k).tier)+talentBookExtra()));
    recordWisdomPractice(state,k,before,skillNumber(k));note('你对着食谱，重新记下几道菜的火候。');return;
  }
  const plan=practicePlan(state,k,mode,teacher||undefined);
  requireGame(!plan.error,plan.error);
  miniSession('study',k,{mode,teacher:plan.teacher?.id||'',cost:plan.cost});
};
function settleStudy(m,grade){
  const s=state,k=m.key,{mode,teacher,cost}=m.plan;
  const row=practicePlan(s,k,mode,teacher||undefined);
  requireGame(!row.error&&row.cost===cost,row.error);
  const {before,book}=row;
  spend(cost);
  let accepted=false,gain;
  if(mode==='teacher'){
    requireGame(teacher===row.teacher.id);
    accepted=dice()<Math.min(.92,.35+row.teacher.bond/150);
    if(accepted){
      const n=s.npcs[teacher];
      n.favorsOwed=(n.favorsOwed||0)+1;
      npcMemoryAdd(teacher,'陪你练习'+CR_SKILLNAME[k]+'，你欠了一份人情。');
    }
    note(actorName(teacher)+(accepted?'应约来陪练。你欠了一份人情。':'没能前来。你照常独自修习。'));
  }
  if(book)gain=talentBookExtra()+skillGainAtBook(before,book.tier);
  else if(accepted)gain=before<100?wlInt(3,4):skillGainAtBook(before);
  else gain=before<100?wlInt(1,2):skillGainAt(before);
  const extra=grade&&k!=='香道'?(['女红','棋'].includes(k)?1:paceDelta(1)):0;
  const insight=s.bright===s.turn&&['书','画','女红'].includes(k)?1:0;
  growSkill(k,paceDelta(gain)+extra+insight);
  recordWisdomPractice(s,k,before,skillNumber(k));
  const result=advanceSkillWork(k,CR_SKILLNAME[k],mode,accepted,skillNumber(k));
  if(extra)note('这一回练得好，额外长进 '+extra+' 点。');
  const it=result.item||result.piece;
  if(it)s.worksFinished=(s.worksFinished||0)+1;
  note(result.completed?it.name+'已成，品相'+it.quality+'，收入'+(result.piece?'曲目册。':'行囊。'):
    result.work.title+' · 第 '+result.work.progress+' 次练习，练满三次成作。');
  if(before<100&&skillNumber(k)>=100)s.artMastery=true;
}
function settleRide(m,grade){
  const s=state,p=s.protagonist,issue=ridingPracticeIssue(s),k='骑射';
  requireGame(!issue,issue);spend(HORSE_TRAIN_COST);
  const qi=p.attributes.体质,before=skillNumber(k),gain=paceDelta(qi>=70?3:qi<40?1:2)+(grade?paceDelta(1):0);
  growSkill(k,gain);
  const diff=Math.floor(skillNumber(k)/20)-Math.floor(before/20);
  if(diff){
    p.constitutionBase=Math.max(p.constitutionBase,qi)+diff;healthChange(diff);note('你已能稳稳坐在鞍上，体质上限提高了。');
  }else note('你在球场练了一回骑射。');
  recordWisdomPractice(s,k,before,skillNumber(k));
}
commands.dropMini=id=>{
  requireGame(state.mini?.id===id);
  delete state.mini;note('这次没有动用材料和精力。');
};
commands.settleMini=(id,grade)=>{
  const s=state,m=s.mini;
  requireGame(m&&m.id===id&&m.at===s.at&&m.turn===s.turn&&(grade===0||grade===1));
  if(m.kind==='study')settleStudy(m,grade);
  else if(m.kind==='ride')settleRide(m,grade);
  else settleWorkshop(m,grade);
  s.miniCounts??={};s.miniCounts[m.key]=(s.miniCounts[m.key]||0)+1;
  if(grade){s.solved??={};s.solved[m.key]=(s.solved[m.key]||0)+1}
  delete s.mini;
};
commands.studio=(type,form,paper,energy,title='')=>{
  const s=state;
  atPlace('studio');
  requireGame(['字','画'].includes(type)&&STUDIO_FORMS[type].some(x=>x.id===form)&&STUDIO_PAPERS.some(x=>x.id===paper)&&
    STUDIO_ENERGIES.includes(energy)&&typeof title==='string'&&title.length<=STUDIO_TITLE_MAX&&/^[\p{Script=Han}，。！？、· 〇《》]*$/u.test(title),'题款请用四十字以内的中文。');
  requireGame(studioSkillOf(s,type).key,'这门才艺还没入门。');
  const row=s.writing?.turn===s.turn?s.writing:(s.writing={turn:s.turn,count:0});
  requireGame(row.count<STUDIO_QUOTA,'本旬已完成两件作品。');
  spend(energy,studioPaper(paper).cost);
  const work=studioMake(s,{type,form,paper,energy,title});row.count++;
  addToInventory([work.item]);note(work.item.name+' · '+work.quality+'。'+work.item.description);
};

// 题库以本局种子和已经结过的同类题数洗牌。轮内不重复，取消不跳题。
function localGenerator(seed){
  let x=seed>>>0;
  return ()=>{
    x=(Math.imul(1664525,x)+1013904223)>>>0;
    return x/4294967296;
  };
}
let miniRandom=localGenerator(0);
function miniCard(kind,list,shift=0){
  const n=Math.max(0,(state.miniCounts?.[kind]||0)-shift);
  const rng=localGenerator(marketHash(state.seed+'/'+kind+'/'+Math.floor(n/list.length)));
  const pool=list.slice();
  for(let i=pool.length-1;i>0;--i){
    const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool[n%pool.length];
}
function boardFor(m,isCurrent){
  miniRandom=localGenerator(m.seed);
  if(m.kind==='cook')return CookCatch.open(m.plan.names);
  if(m.kind==='craft'){
    if(m.key==='药')return PillPress.open();
    if(m.key==='香')return IncenseDial.open();
    return Embroidery.open({canDowngrade:true});
  }
  if(m.key==='棋')return GoPuzzle.open();
  if(m.key==='女红')return Embroidery.open({practice:true});
  if(m.key==='香道')return IncenseDial.open({practice:true});
  return StudioPractice.has(m.key)?StudioPractice.open(m.key,{isCurrent}):ArtsPractice.open(m.key,{isCurrent});
}
function completeGrade(m,result){
  if(result==null||result===false)return null;
  if(m.kind==='craft')return m.key==='绣'?Number(result.penalty!==1):1;
  if(m.kind==='cook')return 1;
  if(m.key==='女红')return Number(result.coverage>=.90);
  if(m.key==='香道')return 1;
  return Number(result.solved===true);
}
