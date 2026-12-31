'use strict';
function brief(text,actor='',source='公报'){
  if(!text)return;
  state.dawn.push({text,actor,source});
  if(actor&&state.npcs[actor]){
    unlockNpc(actor,'听说');
    const seen=state.npcs[actor].sightings??=[];
    seen.push({text,time:fmtTime(),turn:state.turn,source});
    if(seen.length>16)seen.shift();
  }
}
commands.rest=()=>{
  atPlace('home');
  requireGame(!chamberCurrent()&&state.bedchamber.last?.turn!==state.turn);
  const report=resolveNight(state.turn);
  if(report.kind==='me'){
    requireGame(chamberAvailable(report));
    setScene('summon','入夜','皇帝',report.visit?
      '*御前派人来问，帝今夜想来{住处}，你可方便相见？':
      '*御前内侍到了门口，传你今夜往养心殿相见。');
  }else finishXun(report);
};
commands.intercept=()=>{
  requireGame(chamberIntelAttempt(),'眼下不便递话。');
  note('已托御前内侍递话，等今晚的消息。');
};
commands.passNote=()=>{
  requireGame(chamberIntelDecline(),'这桩事已有定夺。');
  note('你嘱咐内侍照旧办，不必另递帖子。');
};
function recordNightTalk(q,player,lines,fx){
  const n=chamberCurrent();
  requireGame(chamberAvailable(n)&&n.phase==='together');
  const emperor=lines.find(l=>l.who==='皇帝')?.text;
  if(emperor){
    n.lines.push({who:'me',talk:true,text:player},{who:'npc',text:emperor,evidence:[{type:'say',text:emperor}]});
    n.exchange={player,emperor,kind:fx.bond||'same'};
    if(fx.bond==='repair')n.exchange.issue=unresolvedNight(state)?.text;
  }
  // 邀约有时不会出现。拒绝后不再重复试探。
  const willing=fx.bond!=='dispute'&&mlFavor(state)>=0&&dice()<(fx.bond==='understanding'?.92:.68);
  chamberReact(n,{player:'none',emperor:willing?'invite':'decline',action:'share'});
  q.lines.push({who:'皇帝',text:willing?NIGHT_INVITE[state.emperorType]:NIGHT_APART[state.emperorType]});
}
commands.nightDecision=verb=>{
  const q=state.scene,n=chamberCurrent();
  requireGame(chamberAvailable(n)&&q.step==='menu'&&q.actor==='皇帝');
  if(verb==='meet'){
    requireGame(q.mode==='summon'&&n.phase==='summons');
    const d=selectTale('night','皇帝');
    n.phase='together';
    requireGame(d,'今夜暂无合适的话题。');
    present(d,'night','皇帝',{at:n.visit?'home':'yangxin'});return;
  }
  requireGame(verb==='declined'?q.mode==='summon':q.mode==='night');
  if(owns(TOUCH_WORDS,verb)){
    requireGame(touchChoices().includes(verb));
    const willing=dice()<Math.min(.96,.64+mlIntimacy(state)/200+(verb==='hand'?.18:0));
    chamberReact(n,{player:'request',emperor:willing?'accept':'decline',action:verb});
    sayBack(q,TOUCH_WORDS[verb][willing?0:1]);return;
  }
  if(verb==='accept'){
    const action=chamberOffer(n)?.action;
    requireGame(owns(TOUCH_WORDS,action)&&chamberAcceptTouch(n,action,n.step));
    sayBack(q,TOUCH_WORDS[action][2]+'|'+NIGHT_INVITE[state.emperorType]);
    chamberReact(n,{player:'none',emperor:'invite',action:'share'});return;
  }
  if(verb==='withdraw'||verb==='hesitate'){
    requireGame(chamberPause(n,verb));sayBack(q,'好，咱们就到这里。你若困了，便先回房歇着。');return;
  }
  if(verb==='separate'&&chamberOffer(n))chamberPause(n,'decline');
  requireGame(chamberRest(n,verb,n.step),'请再确认彼此的心意。');
  n.phase='morning';
  if(n.exchange)chamberBond(n,n.exchange);
  if(verb==='declined'){finishXun();return}
  const rest=verb==='shared'?'*你与帝一同歇下。':'*你与帝各自安寝。';
  // Morning choices follow the actual night outcome, never the pre-consent conversation.
  const morning=verb==='shared'&&state.rev>=(state.storyPackAt??0)?selectTale('morning','皇帝'):null;
  if(morning){
    present(morning,'morning','皇帝',{at:q.at});
    state.scene.lines.unshift(...linesOf(rest,'皇帝'));
  }else setScene('morning','晨起','皇帝',rest+'|*'+chamberMorningText(n),{at:q.at});
};
function finishXun(report={}){
  const s=state,prev=s.turn,old=xunSerial(s.time),exhausted=s.energy===0;
  requireGame(s.bedchamber.last?.turn===prev&&s.bedchamber.last.kind!=='summoned');
  const last=s.bedchamber.last;
  s.scene=null;s.dawn=[];
  closeBanquet(s);
  delete s.bedchamber.active;
  brief(last.kind==='npc'?'昨夜帝召了'+actorName(last.who)+'。':last.note+'。',last.kind==='npc'?last.who:'','起居簿');
  const oldIntel=chamberIntelCurrent(s),result=report.intercept||oldIntel?.settled?.intercept;
  if(result&&oldIntel)brief(result.success?'内侍替你递了帖子，帝改口传了你。':
    result.interrupted?'御前另有安排，内侍没能替你递话。':'帖子递到了，帝没有改主意。',oldIntel.chief,'御前私信');
  if(report.birth)brief('你诞下'+report.birth.gender+report.birth.name+'，孩子'+report.birth.health+'。');
  if(report.loss)brief(report.loss.text);
  s.lastTurn=prev;
  s.energy=100;s.mealCount=0;
  advanceCourtClock(s);
  requireGame(xunSerial(s.time)>old);
  if(s.library.borrowed){s.library.borrowed=null;brief('借阅的书已送回藏书阁。')}
  if(expireAllowanceShortfall())brief('少发的份例已过补领期限。');
  if(s.protagonist.health==='肠胃不适')s.protagonist.health='康健';
  if(pregnancyDue(s)){
    const r=confirmPregnancy();
    if(r)brief(r.doctor+'请脉，你已有一个月身孕，胎象'+r.health+'。');
  }
  npcLifePregnancyTick();
  refreshHeirAges(s);
  for(const h of heirMine(s)){
    const r=h.rites;
    if(!r||r.monthDone)continue;
    heirRiteSchedule(s,h);
    if(s.turn>=r.washDue&&!r.washDone){r.washDone=true;brief(h.name+'办了洗三礼。')}
    if(s.turn>=r.monthDue){r.monthDone=true;brief(h.name+'满月了。');syncHeirRitesRow(s,h)}
  }
  for(const m of CourtyardPlanting.tick(s,prev))brief(m.text);
  for(const g of Wardrobe.deliver(s))brief('司衣坊送来'+g.name+'，已收入衣橱。');
  tickPlayerIllness(s,exhausted);
  const penalty=xunVitalityEnergyPenalty(s);
  s.energy=within(s.energy-penalty);
  if(penalty>=40&&(penalty===100&&!s.exhaustedWarning||(s.restNotice??-12)+12<=s.turn)){
    brief(restAdvice(s),'','起居');s.restNotice=s.turn;
  }
  s.exhaustedWarning=penalty===100;
  fearTick();rankProgOf(s);
  if(Math.floor(old/24)!==Math.floor(xunSerial(s.time)/24)){
    s.protagonist.age++;s.world.emperor.age++;
    for(const [id,n] of Object.entries(s.npcs))if(n.age&&n.rank!=='皇嗣'&&!npcStoryExit(s,id,n))n.age++;
  }
  for(const fn of hooks.turn)fn(s);
  CourtCircles.turn(s);
  prepareFeast(s);
  chamberIntelUpdate();callAtDoor(s);
  for(const m of s.npcLife.news.splice(0))brief(m.text,m.who,m.kind);
  const fest=festivalOf(s.time);
  if(fest)brief('本旬有'+fest.name+'。');
  if(rankLadder(s).canPush)brief('本旬可呈请晋位。');
  s.reports.unshift({turn:s.turn,time:fmtTime(),entries:s.dawn});
  s.reports.length=Math.min(s.reports.length,24);
  const pages=[];
  for(const r of s.dawn){
    if(pages.length&&pages.at(-1).length+r.text.length<112)pages[pages.length-1]+='\n'+r.text;
    else pages.push('*'+r.text);
  }
  setScene('report',fmtTime(),'',pages);
}
function afterReport(){
  const s=state;
  if(s.lastPage){finishLife(s.lastPage);return}
  if(s.butterflyEnd||courtInExile(s))return;
  const d=selectTale('dawn',s.maid);
  if(d&&(d.urgent||dice()<.36))present(d,'event',s.maid);
}


function touchChoices(){
  const n=chamberCurrent();
  if(!n||chamberOffer(n)?.action!=='share'||n.events.length)return [];
  return chamberChoices(n).filter(k=>owns(TOUCH_WORDS,k));
}

function canShareEvening(q){
  const n=chamberCurrent();
  return q?.mode==='night'&&q.actor==='皇帝'&&chamberAvailable(n)&&chamberOffer(n)?.action==='share'&&
    !n.events.length;
}
