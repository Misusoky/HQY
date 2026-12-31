'use strict';
const SOCIAL={gift:4,invite:5,answer:5,letter:10,duty:10,company:10,aid:5,promiseDays:2,sign:25};
function meetingPlace(id,s=state){
  const n=s.npcs[id];
  if(!n||npcStoryExit(s,id,n)||npcLifeRestricted(n,s)||s.butterflyEnd)return '';
  if(id==='皇帝')return activeEmperor(s)&&!s.emperor?.absence?'yangxin':'';
  if(id==='太后'||inCourt(id,s))return 'liugong';
  if(n.servant&&s.servantIds.includes(id))return 'home';
  if(id===s.chief)return 'palaceOffice';
  if(n.rank==='太医')return 'hospital';
  if(n.rank==='侍卫总领')return 'gate';
  return '';
}
function meetingCost(id,s=state){
  return s.npcs[id]?.servant?5:npcVisitEnergy(s,id);
}
function relationTier(id,s=state){
  const a=affinity(id,s);
  return a<0||s.npcs[id]?.part&&s.npcs[id].trust<=-5?3:a>=45?2:a>=15?1:0;
}
function greeting(id){
  const n=state.npcs[id],tier=relationTier(id);
  if(n.part||id==='皇帝')return chooseGreeting(id,tier);
  if(id==='太后')return seniorWords(tier===2?1:0);
  if(id===state.chief)return CHIEF_TALK[n.name][affinity(id)>=CHAMBER_INTEL.chiefBond?'close':'meet'];
  if(n.servant){
    const cfg=SERVANT_TALK[n.servant.skill]||SERVANT_TALK.当值;
    return cfg[tier===2?1:0];
  }
  return n.rank==='太医'?'请过脉，臣再同您说要不要调养。':'今日当值的人都在这里了。{你}是要出宫吗？';
}
// 只承接这一人最近的一次约定、确实收过的东西。与读对白的页数、查看宫谱的次数无关。
function recentVisitWords(id,s=state){
  const n=s.npcs[id],imperial=id==='皇帝';
  if(!n.part&&!imperial)return '';
  const text=imperial?SECOND_AUDIENCE[s.emperorType]:SECOND_MEETING[n.part];
  const a=s.appointments.find(x=>x.actor===id&&x.status!=='booked');
  if(a&&!a.noticed&&s.turn>a.due&&s.turn-a.due<=8){
    a.noticed=true;
    if(a.status==='missed')return text?.[1]||'前一回约好相见，没能等到{您}。这回可有工夫一起坐坐？';
    if(a.status==='broken')return text?.[0]||'前回推了约，今日总算见着{您}了。';
    const event=s.events[a.story];
    if(a.status==='kept'&&event?.actor===id&&event.turn===a.due&&affinity(id)>=0){
      const echo=Stories.get(a.story)?.echoes?.[event.choice];
      if(echo)return echo;
    }
  }
  if(n.parkReply){
    const story=n.parkReply,seen=s.events[story];
    if(seen&&seen.actor===id&&seen.turn<s.turn){
      delete n.parkReply;
      if(s.turn-seen.turn<=6&&relationTier(id,s)!==3){
        const echo=Stories.get(story)?.echoes?.[seen.choice];
        if(echo)return echo;
      }
    }
  }
  const gift=s.lastGift?.[id];
  if(!gift||gift.noticed||s.turn<=gift.turn||s.turn-gift.turn>6||n.declinedGiftTurn>gift.turn)return '';
  gift.noticed=true;
  if(gift.back)return imperial?'你把{旧物}还回来那一日，朕还有话想问。今日又不想问了。':
    '上回{您}把{旧物}还给了{我}。往后再送东西给{您}，得先问一声。';
  if(relationTier(id)===3||!n.inventory?.some(x=>gift.piece?x.pieceId===gift.piece:x.name===gift.name))return '';
  return text?.[2]||'前回的{旧物}是{您}亲自送来的。{我}还想着，什么时候也能给{您}回一份礼。';
}
function beginVisit(id,requested='',visit='visit'){
  const s=state,n=s.npcs[id];
  requireGame(n&&meetingPlace(id,s),'此人眼下不便见客。');
  if(visit==='visit'){
    atPlace(meetingPlace(id,s));
    once('meet/'+id);spend(meetingCost(id));
  }
  if(s.caller===id){s.openingWoo.done=true;delete s.caller;note('来帖的人已经与你见了面。')}
  unlockNpc(id);
  const record=s.visits[id]??={count:0};
  record.count++;record.last=s.turn;
  if(id==='皇帝')applyEmperorPatch('contact',visit==='date'?'如约相见':visit==='stroll'?'你在御花园遇见了帝。':'你来养心殿请安。');
  const talk=numericRules(s)&&visit==='visit'&&inCourt(id);
  const d=talk&&!requested?null:selectTale(visit,id,requested),recall=visit==='visit'?recentVisitWords(id):'';
  const context={date:visit==='date',at:visit==='date'||visit==='stroll'?s.at:meetingBackdrop(id)};
  if(talk)context.talk={count:0};
  if(talk&&!d){
    const hello=relationTier(id)===3?'有话就请直说吧。':relationTier(id)===2?'快坐，今日倒能好好说说话了。':'请坐，喝盏茶吧。';
    setScene('visit',actorName(id),id,recall?[hello, ...recall.split('|')]:hello,context);
  }else if(d){
    present(d,'visit',id,context);
    if(recall)s.scene.lines.unshift(...linesOf(recall,id));
  }else{
    const words=visit==='date'?meetingWords(id,s.at):recall||greeting(id);
    setScene('visit',visit==='date'?'如约而来':actorName(id),id,words,context);
    // 为旧事翻了脸的两人只打过照面，不能当作已经修好。
    if(!n.part||relationTier(id)!==3)changeRelation(id,id==='皇帝'?1:2,1);
  }
  commentAttire(s,id);
  if(visit==='date')scentAtHome(id);
}
function meetingBackdrop(id){
  if(inCourt(id)||id==='太后')return 'residence';
  return state.at;
}
commands.visit=(id,story)=>beginVisit(id,story);
function skillNumber(k,s=state){
  const sk=s.protagonist.skills;
  return Number(sk[skillKeyIn(sk,k)])||0;
}
function growSkill(k,n,s=state){
  const sk=s.protagonist.skills;
  requireGame(SKILL_POOL.includes(k)&&Number.isFinite(n));
  const before=skillNumber(k,s);
  if(numericRules(s)&&before>=160&&n>1)n=Math.ceil(n/2);
  sk[skillKeyIn(sk,k)||k]=before+n;
}
function firstVisibleTaste(s,id,t){
  return [...new Set([...(s.npcs[id]?.firstImpressions||[]),...Object.keys(t.values)])].find(k=>!t.discovered.includes(k));
}
function willingToTake(id,item){
  const n=state.npcs[id],r=affinity(id);
  if(item.pieceId&&Keepsakes.lookup(state,item)?.origin.npc===id)return true;
  if(numericRules()&&n.motive&&n.trust<0&&r<10)return false;
  if(id==='皇帝'&&item?.mat||r<-30)return false;
  if(r>=30||n.servant||item.cook&&item.quality!=='粗陋')return true;
  return dice()<within(72+r-(n.motive?.caution||2)*3,8,93)/100;
}
function offerObject(q,it){
  const s=state,id=q.actor,n=s.npcs[id];
  requireGame(it&&giftAllowed(it)&&Keepsakes.canMove(s,it)&&dialogueGiftAlive(s,id),'这件东西现在不便转交。');
  once('gift/'+id);
  const from=Keepsakes.lookup(s,it)?.origin;
  if(!willingToTake(id,it)){
    const text=giftLine(id,'refuse',it);
    n.declinedGiftTurn=s.turn;
    npcMemoryAdd(id,'你送来'+it.name+'，对方没有收。');
    return sayBack(q,text+'|*'+it.name+'仍在你的行囊里。');
  }
  const handed={...it,count:1};delete handed.uid;
  const proof='你把'+it.name+'亲手交给了'+actorName(id)+'。';
  requireGame(Keepsakes.move(s,it,id,'交付',proof)&&consumeInventoryRef(it));
  (n.inventory??=[]).push(handed);
  const taste=npcTasteOf(s,id),like=taste&&npcTasteFoodMatches(it,taste.values.food);
  if(like)revealMatchedNpcTaste(s,id,{id:'food',value:taste.values.food});
  const back=from?.npc===id;
  changeRelation(id,back?-3:like?5:it.crafted?4:2,back?-4:1);
  (s.lastGift??={})[id]={name:it.name,turn:s.turn,back,piece:it.pieceId||''};
  npcMemoryAdd(id,proof);
  if(it.pieceId)chronicleAdd(proof,[id]);
  if(n.favorsOwed&&!back){n.favorsOwed--;Achievements.grant(s,'oldDebt');note('此前陪练的人情已还一份。')}
  sayBack(q,giftLine(id,back?'return':like?'taste':'accept',it)+'|*'+proof);
}
function recoverObject(q,piece){
  const s=state,id=q.actor,n=s.npcs[id];
  const it=n.inventory?.find(x=>x.pieceId&&x.pieceId===piece);
  requireGame(it&&Keepsakes.canMove(s,it,id));
  once('recover/'+id);
  if(affinity(id)<15&&(n.trust||0)<5)return sayBack(q,'*'+actorName(id)+'不肯把'+it.name+'交还给你。');
  const proof=actorName(id)+'把'+it.name+'交还给你。';
  requireGame(Keepsakes.takeBack(s,it,id,'归还',proof));
  changeRelation(id,-2,-2);npcMemoryAdd(id,proof);chronicleAdd(proof,[id]);sayBack(q,'*'+proof);
}
const TIP_SILVER=new Map([[5,2],[20,5],[50,8]]);
// 规矩严的人不轻易收大额赏钱。推辞也记作问过一次，不扣钱，不能重复试探。
const CHIEF_TIP={
  高德全:[0,0,8],李福安:[3,7,15],王保:[0,0,0],刘全:[0,3,10],陈忠:[5,13,22]
};
function payServant(q,cost){
  const s=state,id=q.actor,n=s.npcs[id],chief=id===s.chief,sv=chief?n:n.servant,amt=TIP_SILVER.get(cost);
  requireGame(sv&&amt&&sv.lastRewardTurn!==s.turn&&affinity(id)<100);
  requireGame(s.protagonist.silver>=cost,'银两不够。');
  sv.lastRewardTurn=s.turn;
  if(chief&&affinity(id)<CHIEF_TIP[n.name][[...TIP_SILVER.keys()].indexOf(cost)]){
    npcMemoryAdd(id,'你要赏'+cost+'两银子，'+n.name+'推辞了。');
    return sayBack(q,CHIEF_TALK[n.name].no+'|*你把银子收了回来。');
  }
  spend(0,cost);n.silver=(n.silver||0)+cost;
  changeRelation(id,amt,1);sv.lastTouch=s.turn;
  npcMemoryAdd(id,'你当面赏了'+cost+'两银子。');
  sayBack(q,chief?CHIEF_TALK[n.name].take:sv.role==='eunuch'?'奴才领赏。':'奴婢谢{你}赏。');
}
function jobRequest(q,target){
  const s=state,n=s.npcs[q.actor];
  requireGame(n.servant&&!s.jobs.some(j=>j.helper===q.actor&&j.status==='pending'));
  here(target);once('job/'+q.actor);spend(SOCIAL.duty);
  if(affinity(q.actor)<10&&dice()>.65)return sayBack(q,'那边我不熟，怕问错了人，反倒叫对方知道。');
  s.jobs.unshift({title:'打听近况',helper:q.actor,target,status:'pending',due:s.turn+1});
  sayBack(q,'我去问问相熟的人。银子等有了回话再给。');
}
function signFor(q,id){
  const s=state,a=q.actor,c=s.cases.find(r=>r.id===id&&r.view&&!r.closed),p=s.plans.find(r=>r.id===id&&r.status==='draft');
  requireGame(inCourt(a)&&a!==(c||p)?.target&&a!==c?.view?.by&&!!(c||p)&&!((c?.view||p).aides.includes(a)));
  once('pledge/'+id+'/'+a,3);spend(SOCIAL.aid);
  if(a===c?.by||affinity(a)<SOCIAL.sign||s.npcs[a].trust<0||dice()<.10){
    npcMemoryAdd(a,'你请她帮忙作证，她没有答应。');
    return sayBack(q,'{我}不知道当时的情形。要具名，还是另请旁人吧。');
  }
  const record=c||p;
  if(c){
    c.view.aides.push(a);
    if(!c.knows.includes(a))c.knows.push(a);
  }
  if(!record.aides.includes(a))record.aides.push(a);
  npcMemoryAdd(a,'答应替你请内务府复查'+OFFENCES[record.topic].book+'。');
  sayBack(q,'{我}可以陪{您}去请他们再核一次。要说谁对谁错，得看过原件。');
}
function company(q,place){
  const s=state,id=q.actor;
  requireGame(inCourt(id)||id==='皇帝');
  requireGame(['home','garden','qushui'].includes(place)&&!s.appointments.some(a=>a.actor===id&&a.status==='booked'));
  once('askDate/'+id,2);spend(SOCIAL.invite);
  const score=affinity(id)+(s.npcs[id].trust||0)+(id==='皇帝'?mlIntimacy(s)/2:0);
  if(score<5||score<30&&dice()<.28){
    return sayBack(q,id==='皇帝'?'那日政事多，别等朕了。':'那日怕是走不开。{您}若要去，就别等{我}。');
  }
  s.appointments.unshift({actor:id,title:'相约'+MEETING_PLACES[place],place,turn:s.turn,due:s.turn+1,status:'booked'});
  const text='下旬在'+MEETING_PLACES[place]+'见。';
  npcMemoryAdd(id,text);sayBack(q,(id==='皇帝'?'好，朕叫人记下来。':'好，就依{您}说的。')+'|*约好'+text);
}
const MEETING_PLACES={home:'你的住处',garden:'御花园',qushui:'曲水亭'};
commands.keepDate=id=>{
  const s=state,b=s.appointments.find(a=>a.actor===id&&a.status==='booked'&&a.due===s.turn);
  requireGame(b&&meetingPlace(id));atPlace(b.place);
  spend(SOCIAL.company);b.status='kept';s.datesKept=(s.datesKept||0)+1;
  s.npcs[id].keptDate=true;
  changeRelation(id,3,4,true);npcMemoryAdd(id,'你如约赴会。');
  beginVisit(id,'','date');
  if(s.scene.story)b.story=s.scene.story;
};
function letterSupplies(s=state){
  return s.inventory.filter(x=>x.src==='商城购入'&&x.count>0&&!x.displayed&&shopModeOf(x.name)==='post');
}
function postReply(x){
  const s=state,id=x.actor;
  const available=meetingPlace(id);
  if(x.paper==='双鲤笺'){
    x.burnt=true;x.text=available?'对方收到了信。双鲤笺已经焚去。':'没能亲手递交，原笺已焚去。';
  }
  if(!available||dice()<(affinity(id)<0?.32:.08)){
    x.status='unanswered';
    const text=!available?'未能将信交给'+actorName(id)+'。':actorName(id)+'没有回音。';
    if(x.paper==='传声鹤')note('纸鹤飞回来了。'+text);else brief(text);
    return;
  }
  x.status='replied';x.reply=replyLetter(id,x.topic,x);
  changeRelation(id,x.topic==='sorry'?4:2,2,x.topic==='sorry');
  npcMemoryAdd(id,x.burnt?'亲手拆过你的双鲤笺。':'曾收到你的信。'+x.text);
  s.mail.unshift({title:x.paper==='传声鹤'?'纸鹤传话':'回信',from:id,text:x.reply,time:fmtTime()});
  if(x.paper==='传声鹤'){
    s.mail.length=Math.min(s.mail.length,36);
    setScene('event','纸鹤传话',id,[{who:'',text:'纸鹤绕过窗纱，落在你手上。'},{who:id,text:x.reply}]);
  }else brief(actorName(id)+'有回信，已收在书匣。',id,'来信');
}
commands.letter=(id,topic,uid='')=>{
  atPlace('home');
  const s=state,n=s.npcs[id];
  requireGame(n?.met&&meetingPlace(id)&&owns(LETTER_TOPICS,topic));
  if(topic==='sorry')requireGame(affinity(id)<0||n.trust<0);
  if(topic==='gift')requireGame(s.lastGift?.[id]);
  const it=uid?letterSupplies().find(x=>x.uid===uid):null;
  requireGame(uid===''||it);
  once('letter/'+id,2);spend(it?focusEnergyCost('使用道具'):SOCIAL.letter);
  if(it){once('prop/'+it.name);requireGame(consumeInventoryRef(it))}
  const text=word(LETTER_TOPICS[topic],id),urgent=it?.name==='传声鹤';
  const x={actor:id,title:'寄信',topic,text,object:s.lastGift?.[id]?.name,due:s.turn+(urgent?0:1),turn:s.turn,status:'pending'};
  if(it)x.paper=it.name;
  s.letters.unshift(x);
  if(urgent)postReply(x);else note('信已封好，等候回音。');
};
function settleSocial(s){
  for(const b of s.appointments.filter(a=>a.status==='booked')){
    if(b.due<s.turn){
      b.status='missed';if(meetingPlace(b.actor))changeRelation(b.actor,-3,-6);
      npcMemoryAdd(b.actor,'你未按约赴会。');brief('你错过了和'+actorName(b.actor)+'的约定。',b.actor,'失约');
    }else if(b.due===s.turn){
      if(!meetingPlace(b.actor)||courtInExile()||affinity(b.actor)<0||dice()<.1){
        b.status='broken';brief(actorName(b.actor)+'托人推了今天的约。',b.actor,'来信');
      }else brief('本旬与'+actorName(b.actor)+'约在'+MEETING_PLACES[b.place]+'。',b.actor,'约期');
    }
  }
  for(const x of s.letters.filter(a=>a.status==='pending'&&a.due<=s.turn))postReply(x);
  for(const job of s.jobs.filter(j=>j.status==='pending'&&j.due<=s.turn)){
    const {helper:a,target:b}=job,who=actorName(b);
    if(!meetingPlace(a)||!inCourt(b)||s.protagonist.silver<2||affinity(a)<0||dice()<.12){
      job.status='cancelled';brief(actorName(a)+'未能办成托付的差事，未支银。');continue;
    }
    const c=s.cases.find(r=>(r.by===b||r.target===b)&&!r.closed);
    if(c&&!c.view)learn(c,'宫人传话','打听到有人来查'+actorName(c.target)+'的'+OFFENCES[c.topic].book+'。');
    else{
      const t=npcTasteOf(s,b),k=firstVisibleTaste(s,b,t);
      if(!k){job.status='cancelled';brief('没打听到新消息，没支银。');continue}
      const found=revealMatchedNpcTaste(s,b,{id:k,value:t.values[k]});
      brief(who+'偏爱'+found.value+'。',b,'宫人传话');
    }
    spend(0,2);s.npcs[a].silver=(s.npcs[a].silver||0)+2;
    job.status='done';changeRelation(a,1,2);
    brief(actorName(a)+'已交差，领了二两银子。',a,'差事');
  }
  s.jobs=s.jobs.slice(0,24);s.mail=s.mail.slice(0,36);s.appointments=s.appointments.slice(0,24);s.letters=s.letters.slice(0,36);
}
hooks.turn.push(settleSocial);

// 只记玩家亲口提出的质疑，绝不根据 NPC 暗中谋划与否改变面上的答话。
function latestChallenge(s,id){
  const r=s.disputes.findLast(x=>x.a===id&&x.b==='player'&&x.challenge);
  return r&&!r.answer&&r.turn<s.turn&&s.turn-r.turn<=7?r:null;
}
function answerChallenge(x,response){
  x.answer=response;
  // 只消解尚未动用的动机。不回收旧案、证物、已经支付的银两或他人已知的事实。
  if(response==='withdraw'&&!x.used)x.used=true;
}
function settleChallenge(s,id,how){
  const r=latestChallenge(s,id);
  requireGame(r);
  answerChallenge(r,how);
  npcMemoryAdd(id,'你'+(how==='withdraw'?'撤回了对她独占':'仍然质疑她独占')+OFFENCES[r.topic].resource+(how==='withdraw'?'的指责。':'。'));
}
function pledge(q,stance,issue){
  const s=state,id=q.actor,n=s.npcs[id],active=n.allied;
  requireGame(inCourt(id)&&['join','break','apology','offend'].includes(stance));
  once('side/'+id);spend(5);
  if(stance==='join'){
    requireGame(!active);
    if(affinity(id)<25||n.trust<8||n.motive.caution>3&&affinity(id)<35)return sayBack(q,'这话{我}得再想想。今日听见的，{我}不会传出去。');
    n.allied={since:s.turn,aid:0};
    changeRelation(id,3,6);npcMemoryAdd(id,'你们私下约好，遇事互相作证。');
    sayBack(q,'若有人拿{您}没做过的事作文章，{我}就替{您}出面。轮到{我}的时候，也请{您}记得这句话。');
  }else if(stance==='break'){
    requireGame(active);delete n.allied;changeRelation(id,-6,-9);
    npcMemoryAdd(id,'你主动解除了盟约。');sayBack(q,'往后再有人来问，{我}只说自己知道的。');
  }else if(stance==='offend'){
    const topic=issue??wlPick(Object.keys(OFFENCES));
    requireGame(owns(OFFENCES,topic));
    const r={a:id,b:'player',topic,challenge:true,key:'r'+(++s.issueSeq),turn:s.turn,used:false,truth:false};
    s.disputes.push(r);changeRelation(id,-7,-6);
    npcMemoryAdd(id,'你当面质疑她在'+OFFENCES[topic].resource+'上的用度。');
    sayBack(q,'*你当面指责'+actorName(id)+'不该独占'+OFFENCES[topic].resource+'。|这些东西都有原单。{您}既然要查，最好把自己那一份也拿来。');
  }else{
    requireGame(affinity(id)<0||n.trust<0);
    if(affinity(id)<-15&&dice()<.34)return sayBack(q,'方才的话听清了。要当这件事没发生过，{我}做不到。');
    const dispute=latestChallenge(s,id);
    if(dispute)answerChallenge(dispute,'withdraw');
    changeRelation(id,5,4,true);npcMemoryAdd(id,'你亲来道歉。');sayBack(q,'{您}肯当面跟{我}说清楚，咱们往后还有话可说。');
  }
}
commands.interact=(action,key,other)=>{
  const s=state,q=s.scene,id=q.actor,n=s.npcs[id];
  requireGame(q.step==='menu'&&['visit','feast','night'].includes(q.mode));
  if(q.mode==='night'){
    requireGame(canShareEvening(q),'今晚已经说好各自歇下。');
    requireGame(['perform','offer','recover','knot'].includes(action),'此刻只宜献艺或赠礼。');
  }
  if(action==='perform')return performArt(q,key,other);
  requireGame((q.mode==='visit'||q.mode==='night')&&meetingPlace(id));
  switch(action){
    case 'talk':return VisitTalk.receive(q,key,other);
    case 'mist':return mistQuestion(q,key,other);
    case 'offer':return offerObject(q,goods(key));
    case 'recover':return recoverObject(q,key);
    case 'knot':return knot(q,key);
    case 'silver':return payServant(q,key);
    case 'job':return jobRequest(q,key);
    case 'sign':return signFor(q,key);
    case 'invite':return company(q,key);
    case 'office':return requestOffice(q);
    case 'stance':return pledge(q,key,other);
    case 'circle':return CourtCircles.request(q,key);
    case 'introduce':return CourtCircles.presentPeer(q,key);
    case 'counsel':return askCounsel(q,key,other);
    case 'askTie':return askWitness(q,key);
    case 'pass':{
      const rule=palacePetition(s);
      requireGame(id==='皇帝'&&rule.eligible&&!courtDetained(s),'宠爱须超过五十，且手上还没有腰牌。');
      addToInventory([{name:'出宫腰牌',count:1,pawnable:false,usable:false,src:'御赐',note:'宫门验过便可免打点银。'}]);
      sayBack(q,'往后拿这面牌子出宫。天黑之前回，别叫守门的人为难。');return;
    }
    case 'chess':{
      once('chess/'+id);spend(focusEnergyCost('对弈'));
      const pc=key&&s.repertoire?.find(x=>x.id===key&&x.skill==='棋');
      requireGame(!key||pc);
      const result=chessRoll(skillNumber('棋'),npcSkillValue(id,'棋'),pc?5+Math.floor(pc.mastery/10):0);
      if(pc)pc.perfCount++;
      changeRelation(id,result==='win'?3:result==='draw'?2:1,1);
      sayBack(q,CHESS_RESPONSE[result]);return;
    }
    case 'observe':{
      once('see/'+id);spend(5);
      const tastes=npcTasteOf(s,id),choice=tastes&&firstVisibleTaste(s,id,tastes);
      if(choice){
        const found=revealMatchedNpcTaste(s,id,{id:choice,value:tastes.values[choice]});
        sayBack(q,'*'+TASTE_TALK[choice].replace('某人',actorName(id)).replace('某物',found.value));
      }else{
        const mem=n.memories?.at(-1);
        sayBack(q,mem?'*你们又说起'+mem.xun+'的事。'+mem.text:'*你没再看出什么特别之处。');
      }
      return;
    }
    default:requireGame(false);
  }
};
function callerAndAlly(s){
  if(s.openingWoo&&!s.openingWoo.done&&!s.caller&&xunSerial(s.time)<=s.openingWoo.until){
    const ids=consorts().filter(id=>entitledVisitor(s,id)&&Math.abs(rankScoreOf(s.npcs[id].rank)-rankScoreOf(s.protagonist.rank))<4);
    if(ids.length){
      const id=s.caller=wlPick(ids);
      brief(actorName(id)+'递了帖子，想登门说句话。',id,'来客');
    }
  }
  for(const id of consorts()){
    const n=s.npcs[id];
    if(n.allied&&(n.trust<0||affinity(id)<10||n.motive.cold>=4&&mlFavor(s)>n.favor+50&&n.trust<18&&dice()<.15)){
      delete n.allied;n.brokeWord='player';changeRelation(id,-4,-6);brief(actorName(id)+'遣人退还盟书。',id,'变故');
    }
  }
  for(const c of s.cases.filter(c=>c.view?.aides.length)){
    for(const id of [...c.view.aides]){
      const n=s.npcs[id];
      if(!inCourt(id)||affinity(id)<20||n.trust<0||PalaceBonds.pair(s,id,c.by)?.ally&&!n.allied&&n.motive.honor<3){
        c.view.aides=c.view.aides.filter(a=>a!==id);
        c.aides=c.aides.filter(a=>a!==id);
        brief(actorName(id)+'撤回了联名核查的请求。',id,'撤保');
      }
    }
  }
}
hooks.turn.unshift(callerAndAlly);
